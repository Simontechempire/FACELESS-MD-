function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}

module.exports = {
  name: "getpp",
  aliases: ["pp", "profilepic", "getpic", "getdp", "dp"],
  desc: "Get profile picture of a user or group",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const meDigits = digits(sender);
    const firstArg = (args[0] || "").toLowerCase();
    const wantGroup = firstArg === "group" || firstArg === "gc" || firstArg === "grp";

    // FIX: Get real JID for a user - check group metadata first for LID
    const getRealJid = async (targetDigits) => {
      if (from?.endsWith("@g.us")) {
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => getAllParticipantIds(x).has(targetDigits));
          if (p) return p.id; // Real JID - fit be @lid or @s.whatsapp.net
        } catch {}
      }
      // Try both formats - LID users need @lid, phone users need @s.whatsapp.net
      // Default to @s.whatsapp.net, fallback go try @lid
      return targetDigits + "@s.whatsapp.net";
    };
    const getSenderJid = async () => {
      if (from?.endsWith("@g.us")) {
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x => {
            const ids = getAllParticipantIds(x);
            return ids.has(meDigits) || ids.has(digits(sender));
          });
          if (p) return p.id;
        } catch {}
      }
      return sender || (meDigits + "@s.whatsapp.net");
    };

    if (wantGroup) {
      if (!from.endsWith("@g.us")) return reply("❌ .getpp group works inside groups only.");
      try {
        const ppUrl = await sock.profilePictureUrl(from, "image");
        const metadata = await sock.groupMetadata(from).catch(() => null);
        const senderJid = await getSenderJid();
        const caption = `┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *GROUP PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Here is the group picture\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Group: ${metadata?.subject || from}\n┃ ├╼⟡ Members: ${metadata?.participants?.length || "?"}\n┃ ├╼⟡ Requested by: @${meDigits}\n┗━━━━━━━━━━━━━━━━━❍`;
        await sock.sendMessage(from, { image: { url: ppUrl }, caption, mentions: [senderJid] }, { quoted: m });
        return;
      } catch (e) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *GROUP PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ❌ No group picture\n┃ ├╼⟡ Reason: Group has no photo\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }

    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    if (ctx?.participant) target = digits(ctx.participant);
    if (ctx?.participantAlt) target = digits(ctx.participantAlt);
    if (!target && ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
    if (!target && args[0] && !wantGroup) target = digits(args[0]);
    if (!target) target = meDigits;

    if (!target || target.length < 7) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *GET PP*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Usage:\n┃ ├╼⟡ .getpp\n┃ ├╼⟡ .getpp @user\n┃ ├╼⟡ .getpp 2348012345678\n┃ ├╼⟡ Reply to user + .getpp\n┃ ├╼⟡ .getpp group\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    // FIX: Use real JID from group, not just target + @s.whatsapp.net
    const jid = await getRealJid(target);
    const senderJid = await getSenderJid();
    const isSelf = target === meDigits || digits(sender) === target;

    try {
      let ppUrl = null;
      try { ppUrl = await sock.profilePictureUrl(jid, "image"); } catch {}
      // FIX: If @s.whatsapp.net fail, try @lid version
      if (!ppUrl && jid.endsWith("@s.whatsapp.net")) {
        try { ppUrl = await sock.profilePictureUrl(target + "@lid", "image"); } catch {}
      }
      if (!ppUrl && jid.endsWith("@lid")) {
        try { ppUrl = await sock.profilePictureUrl(target + "@s.whatsapp.net", "image"); } catch {}
      }
      if (!ppUrl) throw new Error("No PP");

      let displayName = target;
      let about = "";
      try {
        const contact = await sock.onWhatsApp(jid).catch(() => null);
        if (contact?.[0]?.notify) displayName = contact[0].notify;
      } catch {}
      try {
        const status = await sock.fetchStatus(jid).catch(() => null);
        if (status?.status) about = status.status;
      } catch {}

      const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *PROFILE PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *FACELESS X MD*\n┃ ╼⟡  🧸 Here is the profile picture\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Name: ${displayName}\n┃ ├╼⟡ Number: ${target}\n${about ? `┃ ├╼⟡ About: ${about.slice(0, 60)}\n` : ""}┃ ├╼⟡ ${isSelf ? "Your own PP ✅" : "Requested by: @" + meDigits}\n┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(from, {
        image: { url: ppUrl },
        caption: msg,
        mentions: [jid, senderJid]
      }, { quoted: m });
    } catch (e) {
      console.log("[GETPP ERROR]", e.message);
      await sock.sendMessage(from, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *PROFILE PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Status: ❌ No profile picture\n┃ ├╼⟡ Reason: User has no photo or privacy is on\n┃ ├╼⟡ Tip: User must have you saved / PP set to Everyone\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [jid]
      }, { quoted: m });
    }
  }
};
