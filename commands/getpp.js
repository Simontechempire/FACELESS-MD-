function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "getpp",
  aliases: ["pp", "profilepic", "getpic"],
  desc: "Get profile picture of a user",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, m, isOwner, config, reply, sock }) => {
    // Get target: reply OR mention OR number OR self
    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;

    if (ctx?.participant) {
      target = digits(ctx.participant);
    }
    if (!target && ctx?.mentionedJid?.length) {
      target = digits(ctx.mentionedJid[0]);
    }
    if (!target && args[0]) {
      target = digits(args[0]);
    }
    if (!target) {
      target = digits(sender);
    }

    if (!target || target.length < 10) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *GET PP*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ .getpp
┃ ├╼⟡ .getpp @user
┃ ├╼⟡ .getpp 2348012345678
┃ ├╼⟡ Reply to user + .getpp
┗━━━━━━━━━━━━━━━━━❍`);
    }

    const jid = target + "@s.whatsapp.net";

    try {
      // REAL profile picture fetch
      const ppUrl = await sock.profilePictureUrl(jid, "image");

      const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *PROFILE PICTURE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Here is the profile picture
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Number: ${target}
┃ ├╼⟡ Requested by: @${sender}
┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(from, {
        image: { url: ppUrl },
        caption: msg,
        mentions: [jid, sender + "@s.whatsapp.net"]
      });

    } catch (e) {
      // No profile picture or user has privacy
      console.log("[GETPP ERROR]", e.message);
      await sock.sendMessage(from, {
        text: `┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *PROFILE PICTURE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Status: ❌ No profile picture
┃ ├╼⟡ Reason: User has no photo or privacy is on
┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [jid]
      }, { quoted: m });
    }
  }
};
