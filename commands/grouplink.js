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
  name: "grouplink",
  aliases: ["gclink", "link", "invite", "invitelink"],
  desc: "Get group invite link",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides
    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);
    const botJidDigits = digits(sock.user?.id);
    const isBotAdmin = admins.has(botJidDigits);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    if (!isBotAdmin) return reply("❌ Bot must be admin to get group link.");

    const sub = (args[0] || "").toLowerCase();

    // REVOKE: .grouplink revoke / reset
    if (sub === "revoke" || sub === "reset" || sub === "new") {
      try {
        await sock.groupRevokeInvite(chat);
        const code = await sock.groupInviteCode(chat);
        const link = `https://chat.whatsapp.com/${code}`;
        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔗 *GROUP LINK - REVOKED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Old link revoked!
┃ ╼⟡ New Link: ${link}
┗━━━━━━━━━━━━━━━━━❍`);
      } catch (e) {
        return reply("❌ Failed to revoke link. Make sure bot is admin.");
      }
    }

    // GET: .grouplink
    try {
      const code = await sock.groupInviteCode(chat);
      const link = `https://chat.whatsapp.com/${code}`;
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔗 *GROUP LINK*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Members: ${metadata.participants.length}
┃ ╼⟡ Link: ${link}
┗━━━━━━━━━━━━━━━━━❍
┃ Revoke with: .grouplink revoke`);
    } catch (e) {
      return reply("❌ Failed to get group link. Make sure bot is admin.");
    }
  }
};
