const { downloadMediaMessage } = require("@whiskeysockets/baileys");

module.exports = {
  name: "setpp",
  aliases: ["setprofile", "setpic", "botpp"],
  desc: "Set bot profile picture",
  category: "Owner",
  ownerOnly: true,

  execute: async ({ from, sender, m, isOwner, config, reply, sock }) => {
    if (!isOwner) {
      return reply("🔐 Owner only.");
    }

    // Get image: reply to image OR send image with caption .setpp
    let target = null;

    if (m.message?.imageMessage) {
      target = m;
    } else {
      const ctx = m.message?.extendedTextMessage?.contextInfo;
      const q = ctx?.quotedMessage;
      if (q?.imageMessage) {
        target = {
          key: {
            remoteJid: from,
            id: ctx.stanzaId,
            participant: ctx.participant
          },
          message: q
        };
      } else if (m.quoted) {
        target = m.quoted;
      }
    }

    if (!target) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *SET PP*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ Send an image with caption .setpp
┃ ├╼⟡ Reply to an image + .setpp
┃ ├╼⟡ Only bot owner can use this
┗━━━━━━━━━━━━━━━━━❍`);
    }

    try {
      await reply("⏳ Setting bot profile picture, please wait...");

      // Download image buffer - real download
      const buffer = await downloadMediaMessage(
        target,
        "buffer",
        {},
        {
          logger: sock.logger,
          reuploadRequest: sock.updateMediaMessage
        }
      );

      if (!buffer || !Buffer.from(buffer).length) {
        return reply("❌ Could not download image. Try again.");
      }

      // REAL set profile picture
      await sock.updateProfilePicture(sock.user.id, Buffer.from(buffer));

      await sock.sendMessage(from, {
        text: `┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *PROFILE PICTURE UPDATED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Bot profile picture changed
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Changed by: @${sender.replace(/[^0-9]/g, "")}
┃ ├╼⟡ Status: ✅ Success
┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [sender + "@s.whatsapp.net"]
      }, { quoted: m });

    } catch (e) {
      console.log("[SETPP ERROR]", e.message);
      return reply("❌ Failed to set profile picture. Make sure the image is clear and try again.");
    }
  }
};
