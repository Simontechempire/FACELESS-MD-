// Commands/autopresence.js - .autopresence on/off - DM + GROUP - SELF-ATTACH
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join(__dirname, "..", "database", "auto.json");

function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chat, key) { const db = load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }

function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) { if (p.admin === "admin" || p.admin === "superadmin") { for (const id of getAllParticipantIds(p)) admins.add(id); } }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

async function handleAutoPresence(sock, m, chat) {
  try {
    if (!sock || !m?.key || !chat) return false;
    if (m.key.fromMe) return false;
    if (!chat.endsWith("@g.us") && !chat.endsWith("@s.whatsapp.net")) return false;
    if (!isOn(chat, "autopresence")) return false;
    await sock.sendPresenceUpdate("available", chat);
    return true;
  } catch (e) {
    console.log("[autopresence] failed:", e.message);
    return false;
  }
}

// SELF-ATTACH - Per-socket, survives reconnect, no global boolean
const attachedSockets = new WeakSet();
const intervals = new WeakMap();
function attachEngine(sock) {
  if (!sock || attachedSockets.has(sock)) return;
  attachedSockets.add(sock);
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          const from = m.key?.remoteJid;
          if (!from) continue;
          await handleAutoPresence(sock, m, from);
        } catch {}
      }
    } catch {}
  });
  // Keep-alive for global mode - one interval per socket
  const iv = setInterval(async () => {
    try {
      if (isOn("global", "autopresence")) await sock.sendPresenceUpdate("available");
    } catch {}
  }, 30000);
  intervals.set(sock, iv);
  console.log(`✅ AUTOPRESENCE ENGINE ATTACHED`);
}

module.exports = {
  name: "autopresence",
  aliases: ["auto-presence", "presence", "online"],
  desc: "Auto presence - Bot always shows Online - DM + Group",
  category: "Auto",
  ownerOnly: false,
  attachEngine,
  handleAutoPresence,
  isOn,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    // SELF-ATTACH - Running the command once attaches the engine
    attachEngine(sock);

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const isDM = chat?.endsWith("@s.whatsapp.net");
    const action = (args[0] || "").toLowerCase();
    const scope = (args[1] || "").toLowerCase() === "global" ? "global" : "chat";
    const key = scope === "global" ? "global" : chat;

    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOPRESENCE* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Bot Always Online 🟢*\n` +
        `┃ ╼⟡ This Chat: ${isOn(chat, "autopresence") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Global: ${isOn("global", "autopresence") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Turn On: .autopresence on\n` +
        `┃ ╼⟡ Turn Off: .autopresence off\n` +
        `┃ ╼⟡ Global: .autopresence on global\n` +
        `┃ ╼⟡ Works in DM + Group ✅\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (!["on", "off"].includes(action)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOPRESENCE FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Usage*\n┃ ╼⟡ .autopresence on\n┃ ╼⟡ .autopresence off\n┃ ╼⟡ .autopresence on global\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    if (scope === "global") {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autopresence.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (isDM) {
      if (!isAnyOwner(sock, m, sender, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ In DM, only bot owner can set autopresence.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (isGroup) {
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *ADMIN ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only group admins and bot owners can set autopresence.\n┃ ╼⟡ ⛔ You are not admin\n┗━━━━━━━━━━━━━━━━━❍`);
        }
      }
    }

    const db = load(); if (!db[key]) db[key] = {};
    db[key]["autopresence"] = action === "on"; save(db);
    if (action === "on") { try { await sock.sendPresenceUpdate("available", chat); } catch {} }

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOPRESENCE ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Bot Always Online 🟢*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Scope: ${scope === "global" ? "ALL chats" : isDM ? "THIS DM" : "THIS group"}\n` +
      `┃ ╼⟡ Bot will show as Online\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
