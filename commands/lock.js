// ===== lock.js =====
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
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
      if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

module.exports = {
  name: "lock",
  aliases: ["lockgroup", "grouplock", "close", "closegroup"],
  desc: "Lock group - only admins can send messages",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !normList(config?.mainOwner).includes(me)) {
      return reply("⛔ Only group admins and bot owners can lock the group.");
    }
    if (!botAdmin) return reply("⚠️ I am not admin. Make me admin first, then use .lock");
    const senderP = metadata?.participants?.find(p => digits(p.id) === me);
    const senderJid = senderP?.id || (me + "@s.whatsapp.net");
    const reason = args.join(" ") || "No reason";
    try {
      await sock.groupSettingUpdate(chat, "announcement");
      return await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *GROUP LOCKED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡ Only admins can send messages now\n┃ ├╼⟡ Locked by: @${me}\n┃ ├╼⟡ Reason: ${reason}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .unlock to open it again\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [senderJid]
      });
    } catch (e) {
      console.log("[LOCK ERROR]", e.message);
      return reply("⚠️ Could not lock group. Make me admin first.");
    }
  }
};
