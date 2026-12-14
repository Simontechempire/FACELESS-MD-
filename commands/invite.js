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
  name: "invite",
  aliases: ["addmember", "adduser", "inviteuser"],
  desc: "Add user to group by number",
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
    if (!isBotAdmin) return reply("❌ Bot must be admin to add members.");

    if (!args[0]) return reply("❌ Usage: `.invite 234812345678`\nExample: `.invite 234812345678`");

    const target = digits(args[0]);
    if (target.length < 7) return reply("❌ Invalid number. Example: `.invite 234812345678`");

    // Already in group check
    const already = metadata.participants.find(p => digits(p.id) === target);
    if (already) return reply(`❌ @${target} is already in this group.`);

    try {
      await sock.groupParticipantsUpdate(chat, [target + "@s.whatsapp.net"], "add");
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ ✅ *INVITE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Added: @${target}
┃ ╼⟡ Members: ${metadata.participants.length + 1}
┗━━━━━━━━━━━━━━━━━❍`);
    } catch {
      return reply(`❌ Failed to add @${target}.\nUser may have privacy on, blocked bot, or number is invalid.`);
    }
  }
};
