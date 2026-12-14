function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "getpp",
  aliases: ["pp", "profilepic", "getpic", "getdp", "dp"],
  desc: "Get profile picture of a user or group",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, m, isOwner, config, reply, sock }) => {
    const me = digits(sender);

    // UPGRADE: .getpp group / .getpp gc - get group picture
    const firstArg = (args[0] || "").toLowerCase();
    const wantGroup = firstArg === "group" || firstArg === "gc" || firstArg === "grp";

    if (wantGroup) {
      if (!from.endsWith("@g.us")) return reply("❌ .getpp group works inside groups only.");
      try {
        const ppUrl = await sock.profilePictureUrl(from, "image");
        const metadata = await sock.groupMetadata(from).catch(() => null);
        const caption = `┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *GROUP PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Here is the group picture\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Group: ${metadata?.subject || from}\n┃ ├╼⟡ Members: ${metadata?.participants?.length || "?"}\n┃ ├╼⟡ Requested by: @${me}\n┗━━━━━━━━━━━━━━━━━❍`;
        await sock.sendMessage(from, { image: { url: ppUrl }, caption, mentions: [me + "@s.whatsapp.net"] }, { quoted: m });
        return;
      } catch (e) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *GROUP PICTURE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ❌ No group picture\n┃ ├╼⟡ Reason: Group has no photo\n┗━━━━━━━━━━━━━━━━━❍`);
      }
    }

    // Get target: reply OR mention OR number OR self
    let target = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;

    if (ctx?.participant) target = digits(ctx.participant);
    if (!target && ctx?.mentionedJid?.length) target = digits(ctx.mentionedJid[0]);
    // FIX: Ignore "group" word if it was first arg but we already handled it
    if (!target && args[0] && !wantGroup) target = digits(args[0]);
    if (!target) target = me;

    if (!target || target.length < 10) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *GET PP*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Usage:
┃ ├╼⟡ .getpp
┃ ├╼⟡ .getpp @user
┃ ├╼⟡ .getpp 2348012345678
┃ ├╼⟡ Reply to user + .getpp
┃ ├╼⟡ .getpp group
┗━━━━━━━━━━━━━━━━━❍`);
    }

    const jid = target + "@s.whatsapp.net";
    const isSelf = target === me;

    try {
      // UPGRADE: Try HD first, fallback to normal
      let ppUrl = null;
      try { ppUrl = await sock.profilePictureUrl(jid, "image"); } catch {}
      if (!ppUrl) throw new Error("No PP");

      // UPGRADE: Try to get name / about for extra info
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

      const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *PROFILE PICTURE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *FACELESS X MD*
┃ ╼⟡  🧸 Here is the profile picture
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Name: ${displayName}
┃ ├╼⟡ Number: ${target}
${about ? `┃ ├╼⟡ About: ${about.slice(0, 60)}\n` : ""}┃ ├╼⟡ ${isSelf ? "Your own PP ✅" : "Requested by: @" + me}
┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(from, {
        image: { url: ppUrl },
        caption: msg,
        mentions: [jid, me + "@s.whatsapp.net"]
      }, { quoted: m });

    } catch (e) {
      console.log("[GETPP ERROR]", e.message);
      await sock.sendMessage(from, {
        text: `┏━━━━━━━━━━━━━━━━━❍
┃ 🖼️ *PROFILE PICTURE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ User: @${target}
┃ ├╼⟡ Status: ❌ No profile picture
┃ ├╼⟡ Reason: User has no photo or privacy is on
┃ ├╼⟡ Tip: User must have you saved / PP set to Everyone
┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [jid]
      }, { quoted: m });
    }
  }
};
