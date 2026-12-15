const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getFile(botId) { return path.join("./database", `mode_${digits(botId)}.json`); }
function load(botId) {
  try { if (fs.existsSync(getFile(botId))) return JSON.parse(fs.readFileSync(getFile(botId), "utf8")); } catch {}
  return { mode: "public" };
}
function save(botId, data) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2)); globalThis.botMode = data.mode; }
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function isAnyOwner(sock, m, sender, config, isOwner) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (isOwner) return true;
  const ids = getSenderIds(m, sender);
  if (sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid))))) return true;
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
module.exports = {
  name: "private",
  aliases: ["self", "privatemode", "modeself"],
  desc: "Set bot to PRIVATE mode - only owner can use bot",
  category: "Owner",
  ownerOnly: true,
  load, save,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!isAnyOwner(sock, m, sender, config, isOwner)) return reply("🔐 Owner only.");
    const botId = digits(sock.user?.id); // FIX: Bot ID, not sender number
    const data = load(botId);
    data.mode = "private"; data.changedBy = digits(sender); data.changedAt = Date.now();
    save(botId, data);
    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *PRIVATE MODE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *FACELESS X MD*\n┃ ╼⟡  🧸 Bot is now PRIVATE\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Mode: PRIVATE 🔒\n┃ ├╼⟡ Only owner can use bot commands\n┃ ├╼⟡ Others will be ignored\n┃ ├╼⟡ Changed by: @${digits(sender)}\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
