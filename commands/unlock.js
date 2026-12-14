function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "unlock",
  aliases: ["unlockgroup", "groupunlock", "unlockinfo"],
  desc: "Unlock group info - everyone can change group name/photo/desc",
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
      return reply("⛔ Only group admins and bot owners can unlock the group.");
    }

    try {
      // REAL WhatsApp unlock - everyone can edit group info
      await sock.groupSettingUpdate(chat, "unlocked");
      return reply("🔓 Group info unlocked.\n\nStatus: 🔓 UNLOCKED\nEveryone can change group name, photo and description now.\n\nUse .lock to lock it again.");
    } catch (e) {
      console.log("[UNLOCK ERROR]", e.message);
      return reply("⚠️ Could not unlock group. bot is not admin.");
    }
  }
};
