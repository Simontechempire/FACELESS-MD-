"use strict";
// Commands/prefix.js - SINGLE SOURCE OF TRUTH for prefix
// Storage: ./database/prefix.json
// No toggle, no fallback to ".", no guessing
const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "..", "database", "prefix.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function load() {
  try {
    if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch (e) { console.log("[prefix] load failed:", e.message); }
  return {};
}
function save(db) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
}

// REAL: Read fresh from file every time. Never cached.
function getPrefix(botId) {
  const db = load();
  const id = digits(botId);
  if (id && db[id]?.prefix) return db[id].prefix;
  if (db["global"]?.prefix) return db["global"].prefix;
  // Only if never set: use config.js exactly, no hardcoded "." fallback
  const cfgPrefix = require("../config").prefix;
  if (typeof cfgPrefix === "string" && cfgPrefix.length > 0) return cfgPrefix;
  throw new Error("Prefix not set in config.js and not set with .setprefix. Set config.prefix first.");
}

// REAL: Write to file immediately, return the exact prefix saved
function setPrefix(botId, newPrefix) {
  if (typeof newPrefix !== "string" || newPrefix.length === 0 || newPrefix.length > 2) {
    throw new Error("Prefix must be 1-2 characters.");
  }
  const db = load();
  const id = digits(botId);
  if (!id) throw new Error("Bot ID not found. Bot must be connected.");
  if (!db[id]) db[id] = {};
  db[id].prefix = newPrefix;
  db[id].updatedAt = Date.now();
  save(db);
  return newPrefix;
}

module.exports = {
  name: "prefix",
  aliases: ["getprefix", "showprefix"],
  desc: "Show current prefix",
  category: "Owner",
  ownerOnly: false,
  getPrefix,
  setPrefix,
  load,
  save,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    const botId = digits(sock.user?.id);
    const current = getPrefix(botId);
    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔤 *PREFIX*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Current prefix: *${current}*\n┃ ╼⟡ Change it: ${current}setprefix !\n┃ ╼⟡ Example: ${current}menu\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
