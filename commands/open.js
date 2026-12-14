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
  name: "open",
  aliases: ["opengroup", "groupopen", "unlock", "opengc"],
  desc: "Open group - everyone can send messages",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    // FIX: Owner check - digits vs digits
    const authorised = isSenderAdmin || isOwner || normList(config?.mainOwner).includes(me);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can open the group.");
    }

    if (!botAdmin) {
      return reply("⚠️ I am not admin in this group. Make me admin first, then use .open");
    }

    // FIX: Get real JID for mention
    const senderP = metadata?.participants?.find(p => digits(p.id) === me);
    const senderJid = senderP?.id || (me + "@s.whatsapp.net");
    const reason = args.join(" ") || "";

    // Check if already open - avoid useless update
    if (metadata?.announce === false || metadata?.announce === undefined) {
      // Still try to open, WhatsApp doesn't always give announce flag
    }

    try {
      await sock.groupSettingUpdate(chat, "not_announcement");

      // FIX: Use sendMessage with mentions, not reply()
      return await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔓 *GROUP OPENED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Group opened\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: 🔓 OPEN\n┃ ├╼⟡ Everyone can send messages now\n┃ ├╼⟡ Opened by: @${me}\n┃ ├╼⟡ Reason: ${reason || "No reason"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .close to close it again\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [senderJid]
      });
    } catch (e) {
      console.log("[OPEN ERROR]", e.message);
      return reply("⚠️ Could not open group. Make me admin first.");
    }
  }
};
