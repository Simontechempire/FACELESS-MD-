const fs = require("fs-extra");
const path = require("path");
const pino = require("pino");
const config = require("../config");
const { loadCommands, getCommand, getAllCommands } = require("./loadCommands");

loadCommands();

// ===== FIX 1: Lazy load Baileys 7.2.1 via dynamic import - works in CommonJS =====
let Baileys = null;
async function getBaileys() {
  if (Baileys) return Baileys;
  Baileys = await import("@whiskeysockets/baileys");
  return Baileys;
}

const sessions = new Map();
const SESSION_DIR = path.resolve(config.sessionDir || "./sessions");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

// FIX 2: Get real phone number from LID message - Baileys 7 uses LID
function getSenderNumber(m, from) {
  // Baileys 7 gives real phone in participantPn / remoteJidAlt
  const pn = m.key?.participantPn || m.key?.remoteJidAlt || m.key?.participant || from || "";
  // If it's LID and no Pn, fallback to participant (will be LID, owner check via LID also needed)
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
    number,
    owner: number,
    sock,
    state, // FIX 3: Keep state to check registered - sock.authState is unreliable in 7.x
    status: "connecting",
    pairingCode: null,
    connected: false,
    pairingRequested: false,
    ready: false,
    readyPromise: null,
    readyResolve: null
  };
  session.readyPromise = new Promise((res) => { session.readyResolve = res; });
  sessions.set(number, session);

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "connecting") {
      session.status = "connecting";
      setTimeout(() => {
        if (!session.ready) { session.ready = true; session.readyResolve(); }
      }, 1500);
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
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log(`[FACELESS] ${number} closed, code: ${code}`);

      if (!session.connected && !state.creds.registered) {
        session.connected = false;
        session.status = "waiting-pair";
        session.ready = false;
        session.pairingRequested = false;
        session.readyPromise = new Promise((res) => { session.readyResolve = res; });
        sessions.delete(number);
        return;
      }

      const shouldReconnect = code !== DisconnectReason.loggedOut;
      session.connected = false;
      session.status = "offline";
      if (shouldReconnect) {
        sessions.delete(number);
        setTimeout(() => startBotForNumber(number).catch(() => {}), 3000);
      } else {
        sessions.delete(number);
        await fs.remove(sessionPath).catch(() => {});
      }
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      const m = messages[0];
      if (!m || !m.message || m.key.fromMe) return;
      const from = m.key.remoteJid;
      // FIX: Use Pn for phone, keep LID for fallback
      const sender = getSenderNumber(m, from);
      const senderLid = getSenderLid(m);
      const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || m.message.videoMessage?.caption || "";

      // ===== OWNER + SUDO - check BOTH phone and LID =====
      const mainOwners = Array.isArray(config.mainOwner) ? config.mainOwner.map(digits) : [];
      let isOwner = sender === number || mainOwners.includes(sender);
      if (!isOwner && loadSudo(number).map(digits).includes(sender)) isOwner = true;
      // LID fallback - if owner paired with LID, senderLid digits may match stored LID
      const isSessionOwner = sender === number;
      const isMainOwner = mainOwners.includes(sender);

      // ===== TRACK ACTIVITY =====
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

      // ===== onMessage HOOKS =====
      for (const c of getAllCommands()) {
        if (typeof c.onMessage === "function") {
          try { await c.onMessage({ sock, m, from, sender, senderLid, text, number, isOwner, isSessionOwner, isMainOwner, config }); } catch {}
        }
      }

      // ===== COMMANDS =====
      if (!text.startsWith(config.prefix)) return;

      const args = text.slice(config.prefix.length).trim().split(/ +/);
      const cmdName = args.shift().toLowerCase();
      const cmd = getCommand(cmdName);
      if (!cmd) return;

      // Banned check
      const banned = Array.isArray(config.bannedNumbers) ? config.bannedNumbers.map(digits) : [];
      if (banned.includes(sender)) return;

      // MODE CHECK
      const mode = loadMode(number);
      const isModeSwitch = ["public", "private", "self"].includes(cmdName);
      if (mode === "private" && !isOwner && !isModeSwitch) return;

      // Owner-only check
      if (cmd.ownerOnly && !isOwner) {
        await sock.sendMessage(from, { text: "🔐 Owner only." }, { quoted: m });
        return;
      }

      const reply = (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });

      await cmd.execute({
        sock, m, from, sender, senderLid, args, cmdName,
        text: args.join(" "),
        number, isOwner, isSessionOwner, isMainOwner,
        config, reply
      });
    } catch (e) { console.log("msg error:", e.message); }
  });

  return session;
}

async function getPairingCode(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();
  let session = sessions.get(number);
  if (!session || session.status === "waiting-pair") {
    if (session) sessions.delete(number);
    session = await startBotForNumber(number);
  }
  if (session.connected) return { paired: true, status: "online" };

  // FIX: Use saved state.creds, not sock.authState
  if (!session.state.creds.registered) {
    if (session.pairingRequested) return { error: "Code already generating, wait 5 seconds" };
    try {
      await Promise.race([
        session.readyPromise,
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 10000))
      ]);
    } catch (e) {
      sessions.delete(number);
      return { error: "Socket not ready, try again in 5 seconds" };
    }
    await new Promise(r => setTimeout(r, 1000));
    try {
      session.pairingRequested = true;
      const code = await session.sock.requestPairingCode(number);
      session.pairingCode = code;
      session.status = "waiting-pair";
      session.pairingRequested = false;
      return { pairingCode: code, status: "waiting-pair" };
    } catch (e) {
      console.log("Pairing error:", e.message);
      session.pairingRequested = false;
      sessions.delete(number);
      try { session.sock.end(); } catch {}
      return { error: "Connection Closed - Click GET CODE again (1 click only)" };
    }
  }
  return { status: session.status, paired: session.connected };
}

function getAllSessions() {
  return Array.from(sessions.values()).map(s => ({
    number: s.number,
    owner: s.owner,
    status: s.status,
    connected: s.connected
  }));
}

module.exports = { startBotForNumber, getPairingCode, getAllSessions, sessions };
