function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "lock",
  aliases: ["lockgroup", "grouplock", "lockinfo"],
  desc: "Lock group info - only admins can change group name/photo/desc",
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
      return reply("⛔ Only group admins and bot owners can lock the group.");
    }

    try {
      // REAL WhatsApp lock - only admins can edit group info
      await sock.groupSettingUpdate(chat, "locked");
      return reply("🔒 Group info locked.\n\nStatus: 🔒 LOCKED\nOnly admins can change group name, photo and description now.\n\nUse .unlock to unlock it.");
    } catch (e) {
      console.log("[LOCK ERROR]", e.message);
      return reply("⚠️ Could not lock group. Make me admin first.");
    }
  }
};
