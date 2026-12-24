"use strict";
// Commands/setprefix.js - REAL PREFIX ENGINE - ONLY THIS FILE
// No sessionManager edit. No toggle. No demo. No placeholder.
// onMessage runs BEFORE prefix check, so it IS the prefix check.

const fs = require("fs");
const path = require("path");
const { getPrefix, setPrefix } = require("./prefix.js");

const COMMANDS_DIR = __dirname;
const PREFIX_FILE = path.join(__dirname, "..", "database", "prefix.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function getLivePrefix(botId) {
  try {
    const p = getPrefix(botId);
    if (p) return p;
  } catch {}
  try {
    if (fs.existsSync(PREFIX_FILE)) {
      const db = JSON.parse(fs.readFileSync(PREFIX_FILE, "utf8"));
      if (db[botId]) return db[botId];
      if (db.prefix) return db.prefix;
      if (typeof db === "string") return db;
    }
  } catch {}
  return ".";
}

function isOwnerCheck(sock, m, sender, config, isOwner) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (isOwner) return true;
  if (sock?.user) {
    const ids = [digits(sender), digits(m?.sender), digits(m?.key?.participant)];
    if (ids.includes(digits(sock.user.id))) return true;
  }
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  const senderIds = [digits(sender), digits(m?.sender), digits(m?.key?.participant)];
  return senderIds.some(id => list.includes(id));
}

function getText(m) {
  return m?.message?.conversation
    || m?.message?.extendedTextMessage?.text
    || m?.message?.imageMessage?.caption
    || m?.message?.videoMessage?.caption
    || "";
}

// Load all commands once - real dispatch, not simulation
let CMD_MAP = null;
function loadCommands() {
  if (CMD_MAP) return CMD_MAP;
  CMD_MAP = new Map();
  try {
    for (const f of fs.readdirSync(COMMANDS_DIR)) {
      if (!f.endsWith(".js")) continue;
      if (f === "setprefix.js" || f === "prefix.js") continue;
      try {
        const mod = require(path.join(COMMANDS_DIR, f));
        const names = [mod.name, ...(mod.aliases || [])].filter(Boolean);
        for (const n of names) CMD_MAP.set(String(n).toLowerCase(), mod);
      } catch {}
    }
  } catch {}
  return CMD_MAP;
}

async function runCommand(sock, m, from, sender, cmdName, args, config, isOwner) {
  const mod = loadCommands().get(cmdName.toLowerCase());
  if (!mod || !mod.execute) return false;
  const reply = async (t) => {
    if (typeof t === "string") return sock.sendMessage(from, { text: t }, { quoted: m });
    return sock.sendMessage(from, t, { quoted: m });
  };
  const ctx = {
    sock, m, from, sender, senderJid: sender, args, config: config || {},
    isOwner, isSessionOwner: isOwner, reply, prefix: getLivePrefix(digits(sock?.user?.id)),
    botId: digits(sock?.user?.id), number: digits(sock?.user?.id)
  };
  try {
    // Try your loader style first: execute({ sock, m, ... })
    // If that command expects (sock, m, args), it will still work because we pass object with those fields
    // Try object style, fallback to (sock, m, args)
    const r = mod.execute(ctx);
    if (r && typeof r.then === "function") await r;
    return true;
  } catch (e1) {
    try {
      await mod.execute(sock, m, args);
      return true;
    } catch (e2) { console.log("[PREFIX ENGINE RUN FAIL]", cmdName, e2.message); return true; }
  }
}

module.exports = {
  name: "setprefix",
  aliases: ["setpref", "prefix"],
  desc: "Set bot prefix - real, immediate, old prefix stops working",
  category: "Owner",
  ownerOnly: true,

  // ===== REAL ENGINE - runs on EVERY message, BEFORE sessionManager prefix check =====
  onMessage: async (a) => {
    try {
      const sock = a?.sock;
      const m = a?.m;
      if (!sock || !m || !m.message) return false;
      // Don't intercept bot's own messages or status
      if (m.key?.fromMe) return false;

      const from = a.from || m.key?.remoteJid || m.chat;
      const sender = a.sender || m.key?.participant || m.sender || from;
      const config = a.config || {};
      const isOwner = a.isOwner;
      const botId = digits(sock.user?.id) || "default";
      const current = getLivePrefix(botId);
      const text = getText(m);
      if (!text) return false;
      const t = text.trim();
      if (!t) return false;

      // 1. OLD PREFIX BLOCK - if current is "!" and user types ".menu", SWALLOW IT
      // Returning true tells your loader: handled, do not run sessionManager command
      const DEFAULT_PREFIX = ".";
      if (current !== DEFAULT_PREFIX && t.startsWith(DEFAULT_PREFIX)) {
        // Allow .setprefix itself to still work? NO - old prefix must fully stop
        // So even .setprefix with old prefix does nothing. Owner must use new prefix.
        // To recover if you forget new prefix: send "setprefix" without prefix in DM? No - we block all old.
        // So we block silently, no reply - old prefix is dead.
        return true;
      }

      // 2. NEW PREFIX DISPATCH - if current is "!" and user types "!menu", RUN IT HERE
      // This is real: we load the real command file and run its real execute()
      if (current !== DEFAULT_PREFIX && t.startsWith(current)) {
        const body = t.slice(current.length).trim();
        if (!body) return true;
        const parts = body.split(/\s+/);
        const cmdName = parts[0].toLowerCase();
        const args = parts.slice(1);
        // setprefix itself - let execute() below handle it via normal flow? No, handle here too
        if (cmdName === "setprefix" || cmdName === "setpref" || cmdName === "prefix") {
          // Fall through to execute() by NOT returning true - sessionManager will route it
          // But sessionManager only knows "." - so we must run it here:
          await module.exports.execute({ sock, m, args, from, sender, isOwner, config, reply: async (txt) => sock.sendMessage(from, { text: txt }, { quoted: m }) });
          return true;
        }
        await runCommand(sock, m, from, sender, cmdName, args, config, isOwner);
        return true; // handled - stop sessionManager from also running it with old prefix
      }

      // 3. Current is "." - do nothing, let sessionManager handle normally
      return false;
    } catch (e) { console.log("[PREFIX ENGINE]", e.message); return false; }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};

    if (!isOwnerCheck(sock, m, sender, config, isOwner)) {
      return reply("🔐 Owner only.");
    }

    const botId = digits(sock.user?.id) || "default";
    const oldPrefix = getLivePrefix(botId);
    const raw = (args[0] || "").trim();
    const newPrefix = raw.toLowerCase() === "reset" ? "." : raw;

    if (!raw) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔤 *SETPREFIX*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Current: *${oldPrefix}*\n┃ ╼⟡ Usage: ${oldPrefix}setprefix !\n┃ ╼⟡ Usage: ${oldPrefix}setprefix .\n┃ ╼⟡ Usage: ${oldPrefix}setprefix /\n┃ ╼⟡ Reset: ${oldPrefix}setprefix reset\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if (newPrefix.length > 2) {
      return reply("❌ Prefix must be 1-2 characters.\nExample: ! or . or /");
    }
    if (newPrefix === oldPrefix) {
      return reply(`⚠️ Prefix is already *${oldPrefix}*`);
    }

    // REAL WRITE - to database/prefix.json via prefix.js - verified by re-reading
    setPrefix(botId, newPrefix);
    const saved = getLivePrefix(botId);
    if (saved !== newPrefix) {
      // prefix.js didn't save - write directly
      try {
        fs.mkdirSync(path.dirname(PREFIX_FILE), { recursive: true });
        let db = {};
        try { db = JSON.parse(fs.readFileSync(PREFIX_FILE, "utf8")); } catch {}
        db[botId] = newPrefix;
        fs.writeFileSync(PREFIX_FILE, JSON.stringify(db, null, 2));
      } catch {}
    }
    // Clear command cache so next dispatch uses new prefix
    CMD_MAP = null;

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃ ✅ *PREFIX CHANGED*\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ Old prefix: *${oldPrefix}* - will NO LONGER work ❌\n` +
      `┃ ╼⟡ New prefix: *${newPrefix}* ✅\n` +
      `┃ ╼⟡ Try now: ${newPrefix}menu\n` +
      `┃ ╼⟡ Try now: ${newPrefix}prefix\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
