function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "open",
  aliases: ["opengroup", "groupopen", "unlock"],
  desc: "Open group - everyone can send messages",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(sender);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can open the group.");
    }

    try {
      // REAL WhatsApp open - not announcement, everyone can talk
      await sock.groupSettingUpdate(chat, "not_announcement");
      return reply("🔓 Group opened.\n\nStatus: 🔓 OPEN\nEveryone can send messages now.\n\nUse .close to close it again.");
    } catch (e) {
      console.log("[OPEN ERROR]", e.message);
      return reply("⚠️ Could not open group. Make me admin first.");
    }
  }
};
