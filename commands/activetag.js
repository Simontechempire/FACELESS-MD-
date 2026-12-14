const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function loadActivity(botId, groupId) {
  try {
    const file = path.join("./database", `activity_${botId}.json`);
    if (!fs.existsSync(file)) return {};
    const db = JSON.parse(fs.readFileSync(file, "utf8"));
    return db[groupId] || {};
  } catch { return {}; }
}

module.exports = {
  name: "activetag",
  aliases: ["activet", "onlinetag", "activemembers"],
  desc: "Tag members active in last 7 days",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(sender)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    const botId = digits(number);
    const activity = loadActivity(botId, chat);
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const metadata = await sock.groupMetadata(chat);
    const active = metadata.participants.filter(p => {
      const last = activity[digits(p.id)] || 0;
      return last >= sevenDaysAgo;
    });

    if (!active.length) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🟢 *ACTIVE TAG*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ No active members tracked yet.\n┃ ├╼⟡ Bot tracks activity from now on.\n┃ ├╼⟡ Send messages and try again later.\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const members = active.map(p => p.id);
    const names = active.map(p => `@${digits(p.id)}`).join("\n┃ ├╼⟡ ");
    const text = args.join(" ") || "Active members, come here";

    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 🟢 *ACTIVE TAG*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${text}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Active: ${members.length}/${metadata.participants.length}
┃ ├╼⟡ ${names}
┗━━━━━━━━━━━━━━━━━❍`;

    await sock.sendMessage(chat, { text: msg, mentions: members });
  }
};
