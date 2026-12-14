const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

module.exports = {
  name: "setdesc",
  aliases: ["setdescription", "setabout", "changedesc"],
  desc: "Change group description",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides
    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const botJidDigits = digits(sock.user?.id);
    const isBotAdmin = admins.has(botJidDigits);
    if (!isBotAdmin) return reply("❌ Bot must be admin to change group description.");

    if (!args.length) return reply("❌ Usage: `.setdesc New Description`\nExample: `.setdesc Welcome to Blood Poison Group 🔥`");

    const newDesc = args.join(" ");

    try {
      await sock.groupUpdateDescription(chat, newDesc);
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ ✅ *DESCRIPTION UPDATED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ New Description: ${newDesc}
┗━━━━━━━━━━━━━━━━━❍`);
    } catch {
      return reply("❌ Failed to change description. Make sure bot is admin.");
    }
  }
};
