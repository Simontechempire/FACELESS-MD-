const fs = require("fs-extra");
const path = require("path");
const pino = require("pino");
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers
} = require("@whiskeysockets/baileys");
const config = require("../config");

const sessions = new Map(); // number -> { sock, status, pairingCode, owner }
const SESSION_DIR = path.resolve(config.sessionDir);

async function startBotForNumber(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();
  if (!number) throw new Error("Invalid number");
  if (sessions.has(number)) return sessions.get(number);

  await fs.ensureDir(SESSION_DIR);
  const sessionPath = path.join(SESSION_DIR, number);
  await fs.ensureDir(sessionPath);

  const { state, saveCreds } = await useMultiFileAuthState(sessionPath);

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false, // PAIRING ONLY, NO QR
    browser: Browsers.macOS("Chrome"),
    markOnlineOnConnect: true,
    syncFullHistory: false
  });

  const session = {
    number,
    owner: number, // owner of this session = number that linked it
    sock,
    status: "connecting",
    pairingCode: null,
    connected: false
  };
  sessions.set(number, session);

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "open") {
      session.status = "online";
      session.connected = true;
      session.pairingCode = null;
      console.log(`[FACELESS] ${number} ONLINE ✅`);
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = code !== DisconnectReason.loggedOut;
      session.connected = false;
      session.status = "offline";
      console.log(`[FACELESS] ${number} closed, code: ${code}`);

      if (shouldReconnect) {
        // Only this session restarts, others stay online
        sessions.delete(number);
        setTimeout(() => startBotForNumber(number).catch(e => console.log(e.message)), 3000);
      } else {
        // Logged out - delete session folder so user can pair again
        sessions.delete(number);
        await fs.remove(sessionPath).catch(() => {});
      }
    }
  });

  // Handle incoming messages - commands folder is empty for now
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

      // Owner check: session owner OR main owner
      const isSessionOwner = sender === number;
      const isMainOwner = config.mainOwner.includes(sender);
      const isOwner = isSessionOwner || isMainOwner;

      if (cmd === "ping") {
        await sock.sendMessage(from, { text: `🏓 Pong! FACELESS X MD\nSession Owner: ${number}\nYou: ${sender}\nOwner: ${isOwner ? "YES ✅" : "NO"}` }, { quoted: m });
      }
      if (cmd === "owner") {
        await sock.sendMessage(from, { text: `👑 Session Owner: ${number}\nMain Owner: ${config.mainOwner[0]}` }, { quoted: m });
      }
      // Add more commands later in commands/ folder
    } catch (e) { console.log("msg error:", e.message); }
  });

  return session;
}

async function getPairingCode(number) {
  number = String(number).replace(/[^0-9]/g, "").trim();
  let session = sessions.get(number);
  if (!session) session = await startBotForNumber(number);

  // If already connected, no code needed
  if (session.connected) return { paired: true, status: "online" };

  // If not registered, request pairing code - PAIRING METHOD
  if (!session.sock.authState.creds.registered) {
    // Wait a bit for socket to be ready
    await new Promise(r => setTimeout(r, 2000));
    try {
      const code = await session.sock.requestPairingCode(number);
      session.pairingCode = code;
      session.status = "waiting-pair";
      return { pairingCode: code, status: "waiting-pair" };
    } catch (e) {
      console.log("Pairing error:", e.message);
      return { error: "Socket not ready, try again in 5 seconds" };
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

function getSession(number) {
  return sessions.get(String(number).replace(/[^0-9]/g, ""));
}

module.exports = { startBotForNumber, getPairingCode, getAllSessions, getSession, sessions };
