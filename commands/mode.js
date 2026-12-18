// Commands/mode.js - .mode public / private / self - Owner Only, No Hardcoded Number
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
      botBio: "FACELESS X MD - Multi Session Bot", ownerNumber: ""
    };
  }
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function syncToGlobal(db) {
  try {
    global.db = global.db || {}; global.db.settings = global.db.settings || {};
    if (db.mode) global.db.settings.mode = db.mode;
    globalThis.botSettings = db; globalThis.botMode = db.mode;
  } catch {}
}

// ─── OWNER CHECK - Same as grouplink, no hardcoded number ───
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
  name: "mode",
aliases: ["setmode", "botmode", "modeset", "changemode"],
  desc: "Change bot mode public/private/self",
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
        `┃✧ Only bot owner can change mode.\n` +
        `┃ ╼⟡ 👑 You are not owner\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const db = load();
    syncToGlobal(db);

    // .mode - Show current
    if (!args[0]) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *MODE* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Current Mode*\n` +
        `┃ ╼⟡ Mode: *${db.mode}*\n` +
        `┃ ╼⟡ Public: Everyone can use bot\n` +
        `┃ ╼⟡ Private: Owner only\n` +
        `┃ ╼⟡ Self: Bot replies to owner only\n` +
        `┃ ╼⟡ Change: .mode public\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const value = args[0].toLowerCase();
    if (!["public", "private", "self"].includes(value)) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *MODE FAILED* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Invalid mode*\n` +
        `┃ ╼⟡ Use: .mode public\n` +
        `┃ ╼⟡ Use: .mode private\n` +
        `┃ ╼⟡ Use: .mode self\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    const old = db.mode;
    db.mode = value;
    save(db); syncToGlobal(db);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *MODE CHANGED* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Mode Updated*\n` +
      `┃ ╼⟡ Old: ${old}\n` +
      `┃ ╼⟡ New: *${value}*\n` +
      `┃ ╼⟡ Applied live ✅\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
