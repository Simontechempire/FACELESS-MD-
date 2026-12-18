// Commands/welcome.js - .welcome on = send welcome - Works with loader (auto attach)
const axios = require("axios");
const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const DB = path.join("./database", "welcome.json");
const WELCOME_VIDEO = "https://files.catbox.moe/689iu4.mp4";

function loadDB() { try { if (fs.existsSync(DB)) return JSON.parse(fs.readFileSync(DB, "utf8")); } catch {} return {}; }
function saveDB(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); }
function isOn(chat) { return loadDB()[chat] === true; }

function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt);
  return ids;
}

async function sendWelcome(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const user = digits(jid);
    const userP = metadata.participants.find(p => getAllParticipantIds(p).has(user));
    const userJid = userP?.id || jid;
    const groupName = metadata.subject || "Group";
    const members = metadata.participants.length;
    const caption =
`╭───〔 🎉 *W E L C O M E* 〕───╮\n` +
`│\n` +
`│  👋  *@${user} joined...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  🏠  *${groupName}*\n` +
`│  👥  *Members now:* ${members}\n` +
`│  🎉  *Welcome to the family...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  📖  *Read group rules & enjoy!*\n` +
`│  ✨  *Make yourself at home.*\n` +
`│\n` +
`╰───〔 🎉 *WELCOME TO THE GROUP* 〕───╯`;
    try {
      const r = await axios.get(WELCOME_VIDEO, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
      await sock.sendMessage(chat, { video: Buffer.from(r.data), caption, mentions: [userJid], gifPlayback: true, mimetype: "video/mp4" });
    } catch {
      await sock.sendMessage(chat, { text: caption, mentions: [userJid] });
    }
    console.log(`[WLC SENT] @${user} in ${groupName}`);
  } catch (e) { console.log("[WLC ERROR]", e.message); }
}

async function onGroupUpdate(sock, update) {
  try {
    if (!update || !update.participants) return;
    const action = String(update.action || "").toLowerCase();
    if (action !== "add" && action !== "join") return;
    const chat = update.id;
    if (!chat || !chat.endsWith("@g.us")) return;
    if (!isOn(chat)) { console.log(`[WLC SKIP] ${chat} - OFF, run .welcome on`); return; }
    for (const jid of update.participants) {
      if (digits(jid) === digits(sock.user?.id) || digits(jid) === digits(sock.user?.lid)) continue;
      await new Promise(r => setTimeout(r, 800));
      await sendWelcome(sock, chat, jid);
    }
  } catch (e) { console.log("[WLC EV]", e.message); }
}

// ✅ LOADER GO CALL THIS AUTO - no manual line for index.js
function attach(sock) {
  if (!sock || !sock.ev) return;
  if (sock._welcomeAttached) return;
  sock._welcomeAttached = true;
  sock.ev.on("group-participants.update", (update) => onGroupUpdate(sock, update));
  console.log("[WELCOME] Listener attached ✅");
}

module.exports = {
  name: "welcome",
  aliases: ["wlc", "wel"],
  desc: "Welcome new members - .welcome on/off",
  category: "Group",
  ownerOnly: false,
  attachEngine: attach, // <-- your loader dey call this
  attach,
  onGroupUpdate,

  // ✅ BACKUP: Loader wey call onMessage for every message go attach am too
  onMessage: async ({ sock, m, from }) => {
    try {
      attach(sock);
      if (m && from && String(from).endsWith("@g.us")) {
        const stub = m.messageStubType;
        if (stub === 27 || stub === "GROUP_PARTICIPANT_ADD") {
          if (!isOn(from)) return;
          const params = m.messageStubParameters || [];
          for (const jid of params) {
            if (digits(jid) === digits(sock.user?.id)) continue;
            await sendWelcome(sock, from, jid);
          }
        }
      }
    } catch {}
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply, isOwner } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only. Go group, type .welcome on");

    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(chat);
      const ids = getAllSenderIds(m, sender);
      for (const p of meta.participants) {
        if (p.admin === "admin" || p.admin === "superadmin") {
          const pIds = getAllParticipantIds(p);
          for (const id of ids) if (pIds.has(id)) isAdmin = true;
        }
      }
    } catch {}
    const isBotOwner = isOwner || m?.isOwner || m?.key?.fromMe;
    if (!isAdmin && !isBotOwner) return reply("⛔ Only group admins fit turn welcome on/off.");

    const sub = (args[0] || "status").toLowerCase();
    const db = loadDB();

    if (sub === "on") {
      db[chat] = true; saveDB(db); attach(sock);
      await sendWelcome(sock, chat, sender);
      return reply("✅ *WELCOME ON*\n\nNew member join → bot go send welcome video + message.\nTest welcome don send above 👆");
    }
    if (sub === "off") {
      db[chat] = false; saveDB(db);
      return reply("❌ *WELCOME OFF*");
    }
    if (sub === "test") {
      if (!isOn(chat)) return reply("❌ Welcome OFF. Run .welcome on first.");
      await sendWelcome(sock, chat, sender);
      return reply("✅ Test welcome sent!");
    }
    return reply(`🎉 *WELCOME*\n\nStatus: ${isOn(chat) ? "ON ✅" : "OFF ❌"}\n\n.welcome on - Turn ON\n.welcome off - Turn OFF\n.welcome test - Test am`);
  }
};
