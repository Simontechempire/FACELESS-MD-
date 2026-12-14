function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "hidetag",
  aliases: ["ht", "hidden", "hidet"],
  desc: "Hide tag - tag all without showing names",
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

    const text = args.join(" ") || "Hello everyone";
    const metadata = await sock.groupMetadata(chat);
    const members = metadata.participants.map(p => p.id);

    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 👻 *HIDE TAG*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${text}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ You are tagged but names are hidden
┃ ├╼⟡ Members: ${members.length}
┗━━━━━━━━━━━━━━━━━❍`;

    await sock.sendMessage(chat, { text: msg, mentions: members });
  }
};
