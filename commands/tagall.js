function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "tagall",
  aliases: ["everyone", "all"],
  desc: "Tag all members with beautiful list",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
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

    const text = args.join(" ") || "Attention everyone";
    const metadata = await sock.groupMetadata(chat);
    const members = metadata.participants.map(p => p.id);
    const names = metadata.participants.map(p => `@${digits(p.id)}`).join("\n┃ ├╼⟡ ");

    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 📢 *TAG ALL*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${text}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Members: ${members.length}
┃ ├╼⟡ ${names}
┗━━━━━━━━━━━━━━━━━❍`;

    await sock.sendMessage(chat, { text: msg, mentions: members });
  }
};
