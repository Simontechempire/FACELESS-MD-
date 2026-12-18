// Commands/autotyping.js - .autotyping / .autotypinggc / .autotypingdm - 3 Modes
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
          let shouldType = false;
          // 1. BOTH - .autotyping on
          if (isOn(from, "autotyping") || isOn("global", "autotyping")) shouldType = true;
          // 2. GROUP ONLY - .autotypinggc on
          if (isGroup && (isOn(from, "autotypinggc") || isOn("global", "autotypinggc"))) shouldType = true;
          // 3. DM ONLY - .autotypingdm on
          if (isDM && (isOn(from, "autotypingdm") || isOn("global", "autotypingdm"))) shouldType = true;

          if (!shouldType) continue;
          await sock.sendPresenceUpdate("composing", from);
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ AUTOTYPING ENGINE ATTACHED - GC + DM + BOTH`);
}

module.exports = {
  name: "autotyping",
  aliases: ["autotypinggc", "autotypingdm", "autotying", "autotyinggc", "autotyingdm", "typing", "autotype"],
  desc: "Auto typing - Group / DM / Both",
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
    // Also try get command name from message text
    if (!command) {
      const txt = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
      const first = txt.trim().split(/\s+/)[0].replace(/^[./!]/, "").toLowerCase();
      command = first;
    }

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const isDM = chat?.endsWith("@s.whatsapp.net");

    // ─── DETECT MODE ───
    // 1. From command name: .autotypinggc / .autotypingdm / .autotyping
    // 2. From args: .autotyping gc on / .autotyping dm on / .autotyping on
    let mode = "both"; // default
    let cmd = (command || "autotyping").toLowerCase();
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
    const keyName = mode === "gc" ? "autotypinggc" : mode === "dm" ? "autotypingdm" : "autotyping";
    const key = isGlobal ? "global" : chat;

    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOTYPING* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Bot Auto Typing ✍️*\n` +
        `┃ ╼⟡ Both (This Chat): ${isOn(chat, "autotyping") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Group Only: ${isOn(chat, "autotypinggc") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ DM Only: ${isOn(chat, "autotypingdm") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Global Both: ${isOn("global", "autotyping") ? "✅ ON" : "❌ OFF"}\n` +
        `┃\n` +
        `┃ ╼⟡ *GROUP:* .autotypinggc on\n` +
        `┃ ╼⟡ *DM:* .autotypingdm on\n` +
        `┃ ╼⟡ *BOTH:* .autotyping on\n` +
        `┃ ╼⟡ *OFF:* .autotypinggc off / .autotypingdm off / .autotyping off\n` +
        `┃ ╼⟡ *GLOBAL:* .autotyping on global\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    // ─── PERMISSION ───
    // Global = Main Owner only
    if (isGlobal) {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autotyping.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    // DM = Owner only
    else if (isDM) {
      if (!isAnyOwner(sock, m, sender, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ In DM, only bot owner can set autotyping.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    // GROUP = Admin + Owner
    else if (isGroup) {
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *ADMIN ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only group admins and bot owners can set autotyping.\n┃ ╼⟡ ⛔ You are not admin\n┗━━━━━━━━━━━━━━━━━❍`);
        }
      }
    }

    const db = load(); if (!db[key]) db[key] = {};
    db[key][keyName] = action === "on"; save(db);
    if (action === "on") { try { await sock.sendPresenceUpdate("composing", chat); } catch {} }

    const modeLabel = mode === "gc" ? "GROUP ONLY" : mode === "dm" ? "DM ONLY" : "BOTH (Group + DM)";

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOTYPING ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Bot Auto Typing ✍️*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Mode: ${modeLabel}\n` +
      `┃ ╼⟡ Scope: ${isGlobal ? "ALL chats (Global)" : isDM ? "THIS DM" : "THIS group"}\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
