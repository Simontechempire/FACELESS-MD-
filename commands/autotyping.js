// Commands/autotyping.js - .autotyping / .autotypinggc / .autotypingdm - SELF-ATTACH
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

function shouldAutoType(chat) {
  const isGroup = chat?.endsWith("@g.us");
  const isDM = chat?.endsWith("@s.whatsapp.net");
  if (!isGroup && !isDM) return false;
  if (isOn(chat, "autotyping")) return true;
  if (isGroup && isOn(chat, "autotypinggc")) return true;
  if (isDM && isOn(chat, "autotypingdm")) return true;
  return false;
}

async function handleAutoTyping(sock, m, chat) {
  try {
    if (!sock || !m?.key || !chat) return false;
    if (m.key.fromMe) return false;
    if (!m.message) return false;
    if (!shouldAutoType(chat)) return false;
    await sock.sendPresenceUpdate("composing", chat);
    return true;
  } catch (e) {
    console.log("[autotyping] failed:", e.message);
    return false;
  }
}

// SELF-ATTACH - Per-socket, survives reconnect, no global boolean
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
          await handleAutoTyping(sock, m, from);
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
  handleAutoTyping,
  shouldAutoType,
  isOn,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, command;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, command } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; command = ctx.command || ctx.cmd || ctx.commandName; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    // SELF-ATTACH - Running the command once attaches the engine
    attachEngine(sock);
    if (!command) {
      const txt = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
      command = txt.trim().split(/\s+/)[0].replace(/^[./!]/, "").toLowerCase();
    }

    const chat = from;
    const isGroup = chat?.endsWith("@g.us");
    const isDM = chat?.endsWith("@s.whatsapp.net");

    const cmd = (command || "autotyping").toLowerCase();
    let mode = "both";
    if (["autotypinggc", "autotyinggc", "typinggc", "autotypegc"].includes(cmd)) mode = "gc";
    else if (["autotypingdm", "autotyingdm", "typingdm", "autotypedm"].includes(cmd)) mode = "dm";
    else if (["autotyping", "autotying", "typing", "autotype"].includes(cmd)) mode = "both";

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

    if (isGlobal) {
      const senderIds = getAllSenderIds(m, sender);
      if (!isOwner && !isMainOwner(senderIds, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only Main Owner can set global autotyping.\n┃ ╼⟡ 👑 You are not Main Owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (mode === "dm") {
      if (!isAnyOwner(sock, m, sender, config)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ In DM, only bot owner can set autotyping.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }
    else if (isGroup) {
      if (m?.isAdmin !== true) {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if (!isAdmin && !isAnyOwner(sock, m, sender, config)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *ADMIN ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only group admins and bot owners can set autotyping.\n┃ ╼⟡ ⛔ You are not admin\n┗━━━━━━━━━━━━━━━━━❍`);
        }
      }
    } else if (!isGroup && !isDM) {
      return reply("Use this command in a group or DM.");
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
      `┃ ╼⟡ Scope: ${isGlobal ? "ALL chats (Global)" : mode === "dm" ? "THIS DM" : "THIS group"}\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
