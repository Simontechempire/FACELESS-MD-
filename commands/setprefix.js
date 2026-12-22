"use strict";
// Commands/setprefix.js - .setprefix ! - REAL set, no toggle
// Uses Commands/prefix.js as storage. No duplicate storage.
const { getPrefix, setPrefix } = require("./prefix.js");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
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

module.exports = {
  name: "setprefix",
  aliases: ["setpref"],
  desc: "Set bot prefix - real, immediate",
  category: "Owner",
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};

    if (!isOwnerCheck(sock, m, sender, config, isOwner)) {
      return reply("🔐 Owner only.");
    }

    const botId = digits(sock.user?.id);
    const oldPrefix = getPrefix(botId);
    const newPrefix = (args[0] || "").trim();

    if (!newPrefix) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔤 *SETPREFIX*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Current: *${oldPrefix}*\n┃ ╼⟡ Usage: ${oldPrefix}setprefix !\n┃ ╼⟡ Usage: ${oldPrefix}setprefix .\n┃ ╼⟡ Usage: ${oldPrefix}setprefix /\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if (newPrefix.length > 2) {
      return reply("❌ Prefix must be 1-2 characters.\nExample: ! or . or /");
    }

    // REAL WRITE - to ./database/prefix.json via prefix.js
    const saved = setPrefix(botId, newPrefix);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃ ✅ *PREFIX CHANGED*\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ Old prefix: *${oldPrefix}* - will NO LONGER work\n` +
      `┃ ╼⟡ New prefix: *${saved}*\n` +
      `┃ ╼⟡ Try now: ${saved}menu\n` +
      `┃ ╼⟡ Try now: ${saved}prefix\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
