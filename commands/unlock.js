// ===== unlock.js =====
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
  name: "unlock",
  aliases: ["unlockgroup", "groupunlock", "open", "opengroup"],
  desc: "Unlock group - everyone can send messages",
  category: "Group",
  ownerOnly: false,
  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !normList(config?.mainOwner).includes(me)) {
      return reply("⛔ Only group admins and bot owners can unlock the group.");
    }
    if (!botAdmin) return reply("⚠️ I am not admin. Make me admin first, then use .unlock");
    const senderP = metadata?.participants?.find(p => digits(p.id) === me);
    const senderJid = senderP?.id || (me + "@s.whatsapp.net");
    const reason = args.join(" ") || "No reason";
    try {
      await sock.groupSettingUpdate(chat, "not_announcement");
      return await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔓 *GROUP UNLOCKED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡ Everyone can send messages now\n┃ ├╼⟡ Unlocked by: @${me}\n┃ ├╼⟡ Reason: ${reason}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .lock to lock it again\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [senderJid]
      });
    } catch (e) {
      console.log("[UNLOCK ERROR]", e.message);
      return reply("⚠️ Could not unlock group. Make me admin first.");
    }
  }
};
