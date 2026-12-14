function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "kick",
  aliases: ["remove", "k"],
  desc: "Kick a member from group",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, m, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    // Check sender is group admin or owner
    let isSenderAdmin = false;
    let isBotAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const senderP = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));

      const botJid = digits(sock.user?.id);
      const botP = metadata.participants.find(x => digits(x.id) === botJid);
      isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));
    } catch {}

    const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(sender);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can kick members.");
    }

    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot kick. Make me admin first.");
    }

    // Get target: reply to message OR tag OR number
    // 1. Reply
    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    if (ctx?.participant) {
      target = digits(ctx.participant);
    }

    // 2. Mention
    if (!target && ctx?.mentionedJid?.length) {
      target = digits(ctx.mentionedJid[0]);
    }

    // 3. Number: .kick 2348012345678
    if (!target && args[0]) {
      target = digits(args[0]);
    }

    if (!target) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 👢 *KICK*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ .kick @user
┃ ├╼⟡ .kick 2348012345678
┃ ├╼⟡ Reply to user message + .kick
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Cannot kick self / bot / owner
    if (target === digits(sock.user?.id)) {
      return reply("❌ I cannot kick myself.");
    }
    if (target === digits(sender) && !isOwner) {
      return reply("❌ You cannot kick yourself.");
    }
    if (config.mainOwner.includes(target)) {
      return reply("❌ You cannot kick the Main Owner.");
    }

    // Check target is in group and not admin (don't kick other admins unless owner)
    try {
      const metadata = await sock.groupMetadata(chat);
      const targetP = metadata.participants.find(x => digits(x.id) === target);
      if (!targetP) {
        return reply("❌ That user is not in this group.");
      }
      const isTargetAdmin = !!(targetP.admin === "admin" || targetP.admin === "superadmin");
      if (isTargetAdmin && !isOwner) {
        return reply("⛔ You cannot kick another admin. Only bot owner can kick an admin.");
      }
    } catch {}

    const reason = args.slice(1).join(" ") || "No reason given";

    try {
      // REAL KICK
      await sock.groupParticipantsUpdate(chat, [target + "@s.whatsapp.net"], "remove");

      await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍
┃ 👢 *KICKED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 User removed
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Kicked by: @${sender}
┃ ├╼⟡ Reason: ${reason}
┃ ├╼⟡ Group: ${chat}
┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [target + "@s.whatsapp.net", sender + "@s.whatsapp.net"]
      });
    } catch (e) {
      console.log("[KICK ERROR]", e.message);
      return reply("⚠️ Could not kick user. Make me admin and try again.");
    }
  }
};
