const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getFile(botId) { return path.join("./database", `mode_${digits(botId)}.json`); }
function load(botId) { try { if (fs.existsSync(getFile(botId))) return JSON.parse(fs.readFileSync(getFile(botId), "utf8")); } catch {} return { mode: "public" }; }
function save(botId, data) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2)); globalThis.botMode = data.mode; }
// Check if user fit use bot in current mode - CALL FROM connection.js BEFORE commands
function canUse(sock, m, sender, from, config, isOwner) {
  const botId = digits(sock.user?.id);
  const data = load(botId);
  const mode = data.mode || globalThis.botMode || "public";
  if (mode === "public") return true;
  const ids = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant), digits(m?.key?.participantAlt)].filter(Boolean));
  const isOwn = m?.key?.fromMe || isOwner || (sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)))));
  if (isOwn) return true;
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  if (mode === "private") return false;
  if (mode === "modest") {
    // Modest: only in groups, no DM
    if (!from.endsWith("@g.us")) return false;
    return true;
  }
  return true;
}
// Blocked categories in modest mode - connection.js fit check: if mode==modest && category in BLOCKED, skip
function isBlockedInModest(commandCategory, commandName) {
  const blockedCats = ["NSFW", "Fun", "Adult", "Games"];
  const blockedNames = ["truth", "dare", "ship", "kiss", "sex", "porn", "hentai"];
  if (blockedCats.includes(commandCategory)) return true;
  if (blockedNames.includes((commandName || "").toLowerCase())) return true;
  return false;
}
module.exports = {
  name: "mode",
  aliases: ["botmode", "setmode"],
  desc: "Set bot mode - public / private / modest",
  category: "Owner",
  ownerOnly: true,
  load, save, canUse, isBlockedInModest,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const botId = digits(sock.user?.id);
    const data = load(botId);
    const sub = (args[0] || "show").toLowerCase();
    if (sub === "show" || sub === "list" || sub === "status") {
      return reply(`⚙️ *BOT MODE*\n\nCurrent: *${(data.mode || "public").toUpperCase()}*\n\n🌍 .mode public - Everybody fit use bot\n🔒 .mode private - Only owner fit use bot\n🤲 .mode modest - Only groups, no DM, no fun/NSFW cmds\n\nOr use: .public / .private / .modest`);
    }
    // Owner check for changing
    const ids = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
    const isOwn = m?.key?.fromMe || isOwner || (sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)))));
    const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).filter(Boolean);
    let isMain = false; for (const id of ids) if (list.includes(id)) isMain = true;
    if (!isOwn && !isMain) return reply("🔐 Owner only.");
    if (!["public", "private", "modest"].includes(sub)) return reply("Usage: .mode public / private / modest");
    data.mode = sub; data.changedBy = digits(sender); data.changedAt = Date.now();
    save(botId, data);
    const desc = { public: "🌍 Everybody fit use bot", private: "🔒 Only owner fit use bot", modest: "🤲 Only groups, no DM, no fun/NSFW cmds" }[sub];
    return reply(`✅ Mode set to *${sub.toUpperCase()}*\n${desc}`);
  }
};
