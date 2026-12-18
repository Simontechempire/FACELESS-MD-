// Commands/autoread.js - .autoread / .autoreadgc / .autoreaddm - 3 Modes
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "auto.json");

function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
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

// ─── ENGINE INSIDE THIS FILE ───
let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from) continue;
          if (m.key.fromMe) continue;
          const isGroup = from.endsWith("@g.us");
          const isDM = from.endsWith("@s.whatsapp.net");
          if (!isGroup && !isDM) continue;

          // ─── CHECK 3 MODES ───
          let shouldRead = false;
          // 1. BOTH - .autoread on
          if (isOn(from, "autoread") || isOn("global", "autoread")) shouldRead = true;
          // 2. GROUP ONLY - .autoreadgc on
          if (isGroup && (isOn(from, "autoreadgc") || isOn("global", "autoreadgc"))) shouldRead = true;
          // 3. DM ONLY - .autoreaddm on
          if (isDM && (isOn(from, "autoreaddm") || isOn("global", "autoreaddm"))) shouldRead = true;

          if (!shouldRead) continue;
          await sock.readMessages([m.key]);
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
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, command;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, command } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; command = ctx.command || ctx.cmd || ctx.commandName; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    if (!command) {
      const txt = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
      command = txt.trim().split(/\s+/)[0].replace(/^[./!]/, "").toLowerCase();
    }

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const isDM = chat?.endsWith("@s.whatsapp.net");

    // ─── DETECT MODE ───
    let mode = "both";
    let cmd = (command || "autoread").toLowerCase();
    if (cmd.includes("gc") || cmd.includes("group")) mode = "gc";
    else if (cmd.includes("dm")) mode = "dm";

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

    // ─── PERMISSION ───
    if (isGlobal) {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autoread.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (isDM) {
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
      `┃ ╼⟡ Scope: ${isGlobal ? "ALL chats (Global)" : isDM ? "THIS DM" : "THIS group"}\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
