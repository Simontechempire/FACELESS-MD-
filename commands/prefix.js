// Commands/prefix.js - .prefix ! - Owner Only, No Hardcoded Number
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "botsettings.json");

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); }
  catch {
    return {
      prefix: ".", mode: "public", autoread: false, autostatus: false,
      autolike: false, autoreact: false, antibot: false, antilink: false,
      welcome: false, goodbye: false, botName: "FACELESS X MD",
      botBio: "FACELESS X MD - Multi Session Bot", ownerNumber: "",
      fixit: false
    };
  }
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function syncToGlobal(db) {
  try {
    global.db = global.db || {}; global.db.settings = global.db.settings || {};
    global.db.settings.prefix = db.prefix;
    globalThis.botSettings = db;
    globalThis.botPrefix = db.prefix;
    global.prefix = db.prefix;
    global.PREFIX = db.prefix;
    if (global.config) global.config.prefix = db.prefix;
    if (globalThis.config) globalThis.config.prefix = db.prefix;
    if (global.botConfig) global.botConfig.prefix = db.prefix;
    if (global.settings) global.settings.prefix = db.prefix;
    process.env.BOT_PREFIX = db.prefix;
    process.env.PREFIX = db.prefix;
  } catch {}
}

// ─── OWNER CHECK - Same as mode.js, no hardcoded number ───
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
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
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

module.exports = {
  name: "prefix",
  aliases: ["setprefix", "botprefix"],
  desc: "Change bot prefix",
  category: "Bot",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    // ✅ Owner only - No hardcoded number
    if (!isAnyOwner(sock, m, sender, config)) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *OWNER ONLY* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ Only bot owner can change prefix.\n` +
        `┃ ╼⟡ 👑 You are not owner\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const db = load();
    syncToGlobal(db);

    // .prefix - Show current
    if (!args[0]) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *PREFIX* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Current Prefix*\n` +
        `┃ ╼⟡ Prefix: *${db.prefix}*\n` +
        `┃ ╼⟡ Change: ${db.prefix}prefix !\n` +
        `┃ ╼⟡ Example: ${db.prefix}prefix $\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const value = args[0];
    if (value.length > 3) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *PREFIX FAILED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Prefix too long*\n` +
        `┃ ╼⟡ Use 1 char like: ${db.prefix}prefix !\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const old = db.prefix;
    db.prefix = value;
    save(db); syncToGlobal(db);
    if (config) config.prefix = value;

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *PREFIX CHANGED* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Prefix Updated*\n` +
      `┃ ╼⟡ Old: ${old}\n` +
      `┃ ╼⟡ New: *${value}*\n` +
      `┃ ╼⟡ Now use: ${value}menu\n` +
      `┃ ╼⟡ Example: ${value}ping\n` +
      `┃ ╼⟡ Old prefix *${old}* go stop work now\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
