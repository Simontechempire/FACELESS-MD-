// Commands/autoread.js - .autoread / .autoreadgc / .autoreaddm - 3 Modes - FIXED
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

function shouldAutoRead(chat) {
  const isGroup = chat?.endsWith("@g.us");
  const isDM = chat?.endsWith("@s.whatsapp.net");
  if (!isGroup && !isDM) return false;
  if (isOn(chat, "autoread")) return true;
  if (isGroup && isOn(chat, "autoreadgc")) return true;
  if (isDM && isOn(chat, "autoreaddm")) return true;
  return false;
}

async function handleAutoRead(sock, m, chat) {
  try {
    if (!sock || !m?.key || !chat) return false;
    if (m.key.fromMe) return false;
    if (!m.message) return false;
    if (!shouldAutoRead(chat)) return false;
    await sock.readMessages([m.key]);
    return true;
  } catch (e) {
    console.log("[autoread] read failed:", e.message);
    return false;
  }
}

const attachedSockets = new WeakSet();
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
          await handleAutoRead(sock, m, from);
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ AUTOREAD ENGINE ATTACHED - GC + DM + BOTH`);
}

module.exports = {
  name: "autoread",
  aliases: ["autoreadgc", "autoreaddm", "autoseen", "autoseengc", "autoseendm", "seen", "read"],
  desc: "Auto read - Blue tick - Group / DM / Both",
  category: "Auto",
  ownerOnly: false,
  attachEngine,
  handleAutoRead,
  shouldAutoRead,
  isOn,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, command;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, command } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; command = ctx.command || ctx.cmd || ctx.commandName; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    // SELF-ATTACH - No main handler edit needed. Running the command once attaches the engine.
    attachEngine(sock);
    if (!command) {
      const txt = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
      command = txt.trim().split(/\s+/)[0].replace(/^[./!]/, "").toLowerCase();
    }

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const isDM = chat?.endsWith("@s.whatsapp.net");

    const cmd = (command || "autoread").toLowerCase();
    let mode = "both";
    if (["autoreadgc", "autoseengc", "seengc", "readgc"].includes(cmd)) mode = "gc";
    else if (["autoreaddm", "autoseendm", "seendm", "readdm"].includes(cmd)) mode = "dm";
    else if (["autoread", "autoseen", "seen", "read"].includes(cmd)) mode = "both";

    let action = "";
    let scopeArg = "";
    for (const arg of args) {
      const low = String(arg).toLowerCase();
      if (["on", "off"].includes(low)) action = low;
      else if (["gc", "group", "dm", "both", "all", "global"].includes(low)) scopeArg = low;
    }
    if (scopeArg === "gc" || scopeArg === "group") mode = "gc";
    else if (scopeArg === "dm") mode = "dm";
    else if (scopeArg === "both" || scopeArg === "all") mode = "both";
    const isGlobal = scopeArg === "global";
    const keyName = mode === "gc" ? "autoreadgc" : mode === "dm" ? "autoreaddm" : "autoread";
    const key = isGlobal ? "global" : chat;

    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOREAD* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Bot Auto Read - Blue Tick ✓✓*\n` +
        `┃ ╼⟡ Both (This Chat): ${isOn(chat, "autoread") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Group Only: ${isOn(chat, "autoreadgc") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ DM Only: ${isOn(chat, "autoreaddm") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Global Both: ${isOn("global", "autoread") ? "✅ ON" : "❌ OFF"}\n` +
        `┃\n` +
        `┃ ╼⟡ *GROUP:* .autoreadgc on\n` +
        `┃ ╼⟡ *DM:* .autoreaddm on\n` +
        `┃ ╼⟡ *BOTH:* .autoread on\n` +
        `┃ ╼⟡ *OFF:* .autoreadgc off / .autoreaddm off / .autoread off\n` +
        `┃ ╼⟡ *GLOBAL:* .autoread on global\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (isGlobal) {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autoread.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (mode === "dm") {
      if (!isAnyOwner(sock, m, sender, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ In DM, only bot owner can set autoread.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (isGroup) {
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *ADMIN ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only group admins and bot owners can set autoread.\n┃ ╼⟡ ⛔ You are not admin\n┗━━━━━━━━━━━━━━━━━❍`);
        }
      }
    } else if (!isGroup && !isDM) {
      return reply("Use this command in a group or DM.");
    }

    const db = load(); if (!db[key]) db[key] = {};
    db[key][keyName] = action === "on"; save(db);
    if (action === "on" && m?.key) { try { await sock.readMessages([m.key]); } catch {} }

    const modeLabel = mode === "gc" ? "GROUP ONLY" : mode === "dm" ? "DM ONLY" : "BOTH (Group + DM)";

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOREAD ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Bot Auto Read - Blue Tick ✓✓*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Mode: ${modeLabel}\n` +
      `┃ ╼⟡ Scope: ${isGlobal ? "ALL chats (Global)" : mode === "dm" ? "THIS DM" : "THIS group"}\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
