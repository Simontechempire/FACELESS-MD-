const fs = require("fs-extra");
const path = require("path");
const pino = require("pino");
const config = require("../config");
const { loadCommands, getCommand, getAllCommands } = require("./loadCommands");

// FIX: loadCommands is now async (uses dynamic import for Baileys 7) - don't call it sync
loadCommands().catch(e => console.log("[CMD LOAD]", e.message));

let Baileys = null;
async function getBaileys() {
  if (Baileys) return Baileys;
  Baileys = await import("@whiskeysockets/baileys");
  return Baileys;
}

const sessions = new Map();
const SESSION_DIR = path.resolve(config.sessionDir || "./sessions");

// FIX: Rate-limit protection - WhatsApp allows ~2 codes per 30 min
const pairingCooldown = new Map();
const PAIRING_COOLDOWN_MS = 60 * 1000;
const RATE_LIMIT_WAIT_MS = 30 * 60 * 1000;

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getSenderNumber(m, from) {
  const pn = m.key?.participantPn || m.key?.remoteJidAlt || m.key?.participant || from || "";
  return digits(pn);
}
function getSenderLid(m) {
  return m.key?.participant || m.key?.remoteJid || "";
}
function loadMode(botId) {
  try {
    const f = path.join("./database", `mode_${botId}.json`);
    if (!fs.existsSync(f)) return "public";
    return JSON.parse(fs.readFileSync(f, "utf8")).mode || "public";
  } catch { return "public"; }
}
function loadSudo(botId) {
  try {
    const f = path.join("./database", `sudo_${botId}.json`);
    if (!fs.existsSync(f)) return [];
    return JSON.parse(fs.readFileSync(f, "utf8")).sudo || [];
  } catch { return []; }
}
// FIX: Baileys 7 changed error shape - output.statusCode is gone
function getDisconnectCode(lastDisconnect) {
  const err = lastDisconnect?.error;
  if (!err) return "unknown";
  return err?.output?.statusCode || err?.data?.statusCode || err?.statusCode || err?.message || "unknown";
}

async function startBotForNumber(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();
  if (!number) throw new Error("Invalid number");
  if (sessions.has(number)) return sessions.get(number);

  const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion } = await getBaileys();

  await fs.ensureDir(SESSION_DIR);
  const sessionPath = path.join(SESSION_DIR, number);
  await fs.ensureDir(sessionPath);

  const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    auth: state,
    version,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: Browsers.macOS("Chrome"),
    markOnlineOnConnect: true,
    syncFullHistory: false,
    connectTimeoutMs: 60000,
    keepAliveIntervalMs: 10000
  });

  const session = {
    number, owner: number, sock, state,
    status: "connecting", pairingCode: null,
    connected: false, pairingRequested: false,
    ready: false, readyPromise: null, readyResolve: null
  };
  session.readyPromise = new Promise((res) => { session.readyResolve = res; });
  sessions.set(number, session);

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "connecting") {
      session.status = "connecting";
      setTimeout(() => { if (!session.ready) { session.ready = true; session.readyResolve(); } }, 1500);
    }

    if (connection === "open") {
      session.status = "online";
      session.connected = true;
      session.ready = true;
      session.pairingCode = null;
      session.readyResolve();
      console.log(`[FACELESS] ${number} ONLINE ✅`);
    }

    if (connection === "close") {
      // FIX: was showing code: undefined
      const code = getDisconnectCode(lastDisconnect);
      const codeNum = lastDisconnect?.error?.output?.statusCode;
      console.log(`[FACELESS] ${number} closed, code: ${code}`);

      // FIX: If not registered yet (waiting for pairing), DON'T auto-reconnect in loop - that causes rate-overlimit
      if (!session.connected && !state.creds.registered) {
        session.connected = false;
        session.status = "waiting-pair";
        session.ready = false;
        session.pairingRequested = false;
        session.readyPromise = new Promise((res) => { session.readyResolve = res; });
        // Keep session in map so user can retry pairing without creating new socket
        return;
      }

      const shouldReconnect = codeNum !== DisconnectReason.loggedOut && code !== "loggedOut";
      session.connected = false;
      session.status = "offline";
      if (shouldReconnect) {
        sessions.delete(number);
        setTimeout(() => startBotForNumber(number).catch(() => {}), 5000);
      } else {
        sessions.delete(number);
        await fs.remove(sessionPath).catch(() => {});
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      for (const m of messages) {
        if (!m || !m.message || m.key.fromMe) continue;
        const from = m.key.remoteJid;
        const sender = getSenderNumber(m, from);
        const senderLid = getSenderLid(m);
        const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || "";

        const mainOwners = Array.isArray(config.mainOwner) ? config.mainOwner.map(digits) : [];
        let isOwner = sender === number || mainOwners.includes(sender);
        if (!isOwner && loadSudo(number).map(digits).includes(sender)) isOwner = true;
        const isSessionOwner = sender === number;
        const isMainOwner = mainOwners.includes(sender);

        try {
          if (from.endsWith("@g.us")) {
            const aFile = path.join("./database", `activity_${number}.json`);
            let aDb = {};
            if (fs.existsSync(aFile)) aDb = JSON.parse(fs.readFileSync(aFile, "utf8"));
            if (!aDb[from]) aDb[from] = {};
            aDb[from][sender] = Date.now();
            await fs.ensureDir("./database");
            fs.writeFileSync(aFile, JSON.stringify(aDb, null, 2));
          }
        } catch {}

        for (const c of getAllCommands()) {
          if (typeof c.onMessage === "function") {
            try { await c.onMessage({ sock, m, from, sender, senderLid, text, number, isOwner, isSessionOwner, isMainOwner, config }); } catch {}
          }
        }

        if (!text.startsWith(config.prefix)) continue;
        const args = text.slice(config.prefix.length).trim().split(/ +/);
        const cmdName = args.shift().toLowerCase();
        const cmd = getCommand(cmdName);
        if (!cmd) continue;

        const banned = Array.isArray(config.bannedNumbers) ? config.bannedNumbers.map(digits) : [];
        if (banned.includes(sender)) continue;

        const mode = loadMode(number);
        const isModeSwitch = ["public", "private", "self"].includes(cmdName);
        if (mode === "private" && !isOwner && !isModeSwitch) continue;

        if (cmd.ownerOnly && !isOwner) {
          await sock.sendMessage(from, { text: "🔐 Owner only." }, { quoted: m });
          continue;
        }

        const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });
        await cmd.execute({ sock, m, from, sender, senderLid, args, cmdName, text: args.join(" "), number, isOwner, isSessionOwner, isMainOwner, config, reply });
      }
    } catch (e) { console.log("msg error:", e.message); }
  });

  return session;
}

async function getPairingCode(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();

  // FIX: WhatsApp rate-limit block
  const blockedUntil = pairingCooldown.get(`blocked_${number}`);
  if (blockedUntil && Date.now() < blockedUntil) {
    const mins = Math.ceil((blockedUntil - Date.now()) / 60000);
    return { error: `Rate limited by WhatsApp. Wait ${mins} min. Do NOT keep clicking.` };
  }
  const lastReq = pairingCooldown.get(number);
  if (lastReq && Date.now() - lastReq < PAIRING_COOLDOWN_MS) {
    return { error: "Code already generating, wait 60 seconds. Do NOT click multiple times." };
  }

  let session = sessions.get(number);
  if (!session) session = await startBotForNumber(number);
  if (session.connected) return { paired: true, status: "online" };

  if (!session.state.creds.registered) {
    if (session.pairingRequested) return { error: "Code already generating, wait 5 seconds" };
    try {
      await Promise.race([
        session.readyPromise,
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10000))
      ]);
    } catch (e) {
      return { error: "Socket not ready, try again in 5 seconds" };
    }
    await new Promise(r => setTimeout(r, 1000));
    try {
      session.pairingRequested = true;
      pairingCooldown.set(number, Date.now());
      const code = await session.sock.requestPairingCode(number);
      session.pairingCode = code;
      session.status = "waiting-pair";
      session.pairingRequested = false;
      return { pairingCode: code, status: "waiting-pair" };
    } catch (e) {
      console.log("Pairing error:", e.message);
      session.pairingRequested = false;
      if (e.message && e.message.toLowerCase().includes("rate")) {
        pairingCooldown.set(`blocked_${number}`, Date.now() + RATE_LIMIT_WAIT_MS);
        session.status = "rate-limited";
        return { error: "WhatsApp Rate Limit: Too many codes. Wait 30 minutes, then click GET CODE ONCE." };
      }
      // FIX: Don't delete session on generic error - keep it so retry doesn't create new socket + new rate limit
      session.status = "waiting-pair";
      return { error: "Connection Closed - Click GET CODE again (1 click only)" };
    }
  }
  return { status: session.status, paired: session.connected };
}

function getAllSessions() {
  return Array.from(sessions.values()).map(s => ({ number: s.number, owner: s.owner, status: s.status, connected: s.connected }));
}

module.exports = { startBotForNumber, getPairingCode, getAllSessions, sessions };
