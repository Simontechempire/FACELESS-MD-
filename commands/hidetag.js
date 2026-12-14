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
  name: "hidetag",
  aliases: ["ht", "hidden", "hidet", "htag"],
  desc: "Hide tag - tag all without showing names",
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

    const text = args.join(" ").trim() || "Hello everyone";

    // FIX: Normalize mentions - LID / : format breaks tagging
    const botId = digits(sock.user?.id);
    const allMembers = metadata.participants
      .map(p => digits(p.id) + "@s.whatsapp.net")
      .filter(jid => digits(jid) !== botId); // don't tag bot

    if (!allMembers.length) return reply("❌ No members to tag.");

    // UPGRADE: Chunking - WhatsApp limits mentions, split 40 per message
    const CHUNK = 40;
    const chunks = [];
    for (let i = 0; i < allMembers.length; i += CHUNK) {
      chunks.push(allMembers.slice(i, i + CHUNK));
    }

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const header = chunks.length > 1
        ? `👻 *HIDE TAG* (${i + 1}/${chunks.length})`
        : `👻 *HIDE TAG*`;

      // UPGRADE: Show text only on first chunk, rest are clean hide-tag
      const bodyText = i === 0 ? text : "Continued...";

      const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ ${header}
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${bodyText}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ You are tagged but names are hidden
┃ ├╼⟡ Members: ${allMembers.length} total | This part: ${chunk.length}
┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(chat, {
        text: msg,
        mentions: chunk
      }, { quoted: i === 0 ? m : undefined });

      if (i < chunks.length - 1) await new Promise(r => setTimeout(r, 600));
    }

    // Silent confirm - react, don't spam extra message
    try {
      await sock.sendMessage(chat, { react: { text: "👻", key: m.key } });
    } catch {}
  }
};
