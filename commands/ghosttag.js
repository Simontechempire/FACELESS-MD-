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
  name: "ghosttag",
  aliases: ["ghost", "gtag", "invisibletag", "hidetag"],
  desc: "Ghost tag - tag all with invisible message",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides
    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    // FIX: Normalize mentions - LID / : format breaks tagging
    const botId = digits(sock.user?.id);
    const allMembers = metadata.participants
      .map(p => digits(p.id) + "@s.whatsapp.net")
      .filter(jid => digits(jid) !== botId); // don't tag bot

    if (!allMembers.length) return reply("❌ No members to tag.");

    const custom = args.join(" ").trim();

    // UPGRADE: Real ghost - zero-width chars + hidden mentions
    // \u200b = zero-width space, \u2060 = word joiner - invisible but WhatsApp still pings
    const ZW = "\u200b\u2060\u200b";
    const ghostText = custom
      ? `${ZW}\n${custom}\n${ZW}`
      : ZW;

    // UPGRADE: Chunking - WhatsApp limits mentions, split 40 per message
    const CHUNK = 40;
    const chunks = [];
    for (let i = 0; i < allMembers.length; i += CHUNK) {
      chunks.push(allMembers.slice(i, i + CHUNK));
    }

    // UPGRADE: If custom text, show it only once, rest are pure ghost
    for (let i = 0; i < chunks.length; i++) {
      const textToSend = i === 0 ? ghostText : ZW;
      await sock.sendMessage(chat, {
        text: textToSend,
        mentions: chunks[i]
      }, { quoted: i === 0 ? m : undefined });
      if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 600));
    }

    // Confirm to admin only via reaction - so group doesn't see extra message
    try {
      await sock.sendMessage(chat, { react: { text: "👻", key: m.key } });
    } catch {}
  }
};
