function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "promote",
  aliases: ["makeadmin", "admin"],
  desc: "Promote member to admin",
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
    if (!targets.length) return reply("❌ Usage: `.promote @user`");
    await sock.groupParticipantsUpdate(chat, targets, "promote");
    return reply(`✅ Promoted ${targets.length} user(s) to admin.`);
  }
};
