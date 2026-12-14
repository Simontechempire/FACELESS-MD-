function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "open",
  aliases: ["opengroup", "groupopen", "unlock", "opengc"],
  desc: "Open group - everyone can send messages",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Same admin check as close
    let admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    try {
      const metadata = await sock.groupMetadata(chat);
      for (const p of metadata.participants) {
        const id = digits(p.id);
        if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
        if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
      }
    } catch {}

    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can open the group.");
    }
    if (!botAdmin) return reply("⚠️ I am not admin in this group. Make me admin first.");

    try {
      await sock.groupSettingUpdate(chat, "not_announcement");
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔓 *GROUP OPENED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Status: 🔓 OPEN
┃ ├╼⟡ Everyone can send messages now
┃ ├╼⟡ Opened by: @${me}
┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[OPEN ERROR]", e.message);
      return reply("⚠️ Could not open group. Make me admin first.");
    }
  }
};
