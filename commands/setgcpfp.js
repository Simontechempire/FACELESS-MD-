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
  name: "setgcpfp",
  aliases: ["setgcpp", "setgrouppp", "setpp", "grouppp"],
  desc: "Change group profile picture",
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
    if (!isBotAdmin) return reply("❌ Bot must be admin to change group picture.");

    // GET IMAGE - quoted image OR image sent with caption
    let quotedMsg = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    let imageMsg = null;

    if (quotedMsg?.imageMessage) {
      imageMsg = quotedMsg.imageMessage;
    } else if (m?.message?.imageMessage) {
      imageMsg = m.message.imageMessage;
    } else if (m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage) {
      imageMsg = m.message.extendedTextMessage.contextInfo.quotedMessage.imageMessage;
    }

    if (!imageMsg) {
      return reply("❌ Usage: Send / reply to an image with `.setgcpfp`\nExample: Reply to image + type `.setgcpfp`");
    }

    try {
      // Download image - Baileys 7 style
      const { downloadMediaMessage } = await import("@whiskeysockets/baileys");
      let buffer = null;

      // Try via m download
      try {
        // If quoted, build fake message for download
        if (quotedMsg?.imageMessage) {
          const quotedKey = m.message.extendedTextMessage.contextInfo.stanzaId;
          const quotedParticipant = m.message.extendedTextMessage.contextInfo.participant;
          buffer = await downloadMediaMessage(
            { key: { remoteJid: chat, id: quotedKey, participant: quotedParticipant }, message: quotedMsg },
            "buffer",
            {},
            { logger: { level: "silent" }, reuploadRequest: sock.updateMediaMessage }
          );
        } else {
          buffer = await downloadMediaMessage(m, "buffer", {}, { logger: { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        }
      } catch {}

      if (!buffer) return reply("❌ Failed to download image. Try again.");

      await sock.updateProfilePicture(chat, buffer);

      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ ✅ *GROUP PICTURE UPDATED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Group picture changed successfully!
┗━━━━━━━━━━━━━━━━━❍`);
    } catch {
      return reply("❌ Failed to change group picture. Make sure bot is admin and image is valid.");
    }
  }
};
