function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "demote",
  aliases: ["removeadmin", "unadmin"],
  desc: "Demote admin to member",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    const metadata = await sock.groupMetadata(chat);
    const me = digits(sender);
    const isAdmin = metadata.participants.find(p => digits(p.id) === me && (p.admin === "admin" || p.admin === "superadmin"));
    if (!isAdmin && !isOwner && !config.mainOwner.includes(me)) return reply("⛔ Only admins can use this.");
    let targets = [];
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    for (const j of mentioned) targets.push(j);
    const quoted = m?.message?.extendedTextMessage?.contextInfo?.participant;
    if (quoted) targets.push(quoted);
    if (!targets.length) return reply("❌ Usage: `.demote @user`");
    await sock.groupParticipantsUpdate(chat, targets, "demote");
    return reply(`✅ Demoted ${targets.length} user(s).`);
  }
};
