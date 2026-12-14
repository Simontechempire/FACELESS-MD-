const { downloadMediaMessage } = require("@whiskeysockets/baileys");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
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

    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    // FIX: Owner check - digits vs digits
    if (!isSenderAdmin && !isOwner && !normList(config?.mainOwner).includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const botJidDigits = digits(sock.user?.id);
    const isBotAdmin = admins.has(botJidDigits);
    if (!isBotAdmin) return reply("❌ Bot must be admin to change group picture.");

    // GET IMAGE - quoted image OR image sent with caption
    const ctx = m?.message?.extendedTextMessage?.contextInfo;
    const quotedMsg = ctx?.quotedMessage;
    let isQuoted = !!quotedMsg?.imageMessage;
    let isOwn = !!m?.message?.imageMessage;

    if (!isQuoted && !isOwn) {
      return reply("❌ Usage: Send / reply to an image with `.setgcpfp`\nExample: Reply to image + type `.setgcpfp`");
    }

    try {
      let buffer = null;

      if (isQuoted) {
        // FIX: Full key - fromMe needed for download
        buffer = await downloadMediaMessage(
          {
            key: {
              remoteJid: chat,
              id: ctx.stanzaId,
              participant: ctx.participant,
              fromMe: digits(ctx.participant) === botJidDigits
            },
            message: quotedMsg
          },
          "buffer",
          {},
          { logger: sock.logger, reuploadRequest: sock.updateMediaMessage }
        );
      } else {
        buffer = await downloadMediaMessage(
          m, "buffer", {},
          { logger: sock.logger, reuploadRequest: sock.updateMediaMessage }
        );
      }

      if (!buffer || !Buffer.from(buffer).length) {
        return reply("❌ Failed to download image. Try again.");
      }

      await sock.updateProfilePicture(chat, Buffer.from(buffer));

      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ ✅ *GROUP PICTURE UPDATED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ Group picture changed successfully!\n┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[SETGCPPF ERROR]", e?.message || e);
      return reply("❌ Failed to change group picture. Make sure bot is admin and image is valid.");
    }
  }
};
