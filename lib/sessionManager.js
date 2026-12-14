const fs = require("fs-extra");
const path = require("path");
const pino = require("pino");
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys");
const config = require("../config");
const { loadCommands, getCommand, getAllCommands } = require("./loadCommands");
const sessions = new Map();
const SESSION_DIR = path.resolve(config.sessionDir);

async function startBotForNumber(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();
  if (!number) throw new Error("Invalid number");
  if (sessions.has(number)) return sessions.get(number);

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
// MODE CHECK - public / private
try {
  const fsM = require("fs");
  const pathM = require("path");
  const modeFile = pathM.join("./database", `mode_${number}.json`);
  let mode = "public";
  if (fsM.existsSync(modeFile)) {
    mode = JSON.parse(fsM.readFileSync(modeFile, "utf8")).mode || "public";
  }
  const _cmdNameEarly = text.slice(config.prefix.length).trim().split(/ +/)[0]?.toLowerCase();
  // Always allow owner to use .public / .private to switch back
  const isModeSwitch = _cmdNameEarly === "public" || _cmdNameEarly === "private" || _cmdNameEarly === "self";
  if (mode === "private" && !_isOwnerForHooks && !isModeSwitch) return;
} catch {}
      // FIX: Not yet paired = DO NOT LOOP, just let user click again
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
      const sender = (m.key.participant || from || "").replace(/[^0-9]/g, "");
      const text = m.message.conversation || m.message.extendedTextMessage?.text || "";
      if (!text.startsWith(config.prefix)) return;
      const args = text.slice(config.prefix.length).trim().split(/ +/);
      const cmd = args.shift().toLowerCase();
      const isOwner = sender === number || config.mainOwner.includes(sender);
      if (cmd === "ping") {
  const speed = Date.now() - (m.messageTimestamp * 1000);
  const txt = `*┏━━━━━━━━━━━━━━━━━❍
┃ 🏓 *PONG!*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Speed: ${speed}ms
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Session Owner: ${number}
┃ ├╼⟡ You: ${sender}
┃ ├╼⟡ Owner: ${isOwner ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ Mode: ${config.mode}
┃ ├╼⟡ Prefix: ${config.prefix}
┃ ├╼⟡ Status: ONLINE ✅
┗━━━━━━━━━━━━━━━━━❍*`;
  await sock.sendMessage(from, { text: txt }, { quoted: m });
}

if (cmd === "owner") {
  const txt = `*┏━━━━━━━━━━━━━━━━━❍
┃ 👑 *OWNER INFO*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Main Owner: Faceless
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡
┃ ├╼⟡ Session Owner: ${number}
┃ ├╼⟡ Main Owner: ${config.mainOwner[0]}
┃ ├╼⟡ You: ${sender}
┃ ├╼⟡ Your Access: ${isOwner ? "OWNER ✅" : "USER"}
┃ ├╼⟡ Bot: ${config.botName}
┗━━━━━━━━━━━━━━━━━❍*`;
  await sock.sendMessage(from, { text: txt }, { quoted: m });
        }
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

  if (!session.sock.authState.creds.registered) {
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
