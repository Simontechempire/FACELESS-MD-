function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "close",
  aliases: ["closegroup", "groupclose", "lock"],
  desc: "Close group - only admins can send messages",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("*❌ This command works inside groups only*.");
    }

    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(sender);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can close the group.");
    }

    try {
      // REAL WhatsApp close - announcement mode, only admins can talk
      await sock.groupSettingUpdate(chat, "announcement");
      return reply("🔒 Group closed.\n\nStatus: 🔒 CLOSED\nOnly admins can send messages now.\n\nUse .open to open it again.");
    } catch (e) {
      console.log("[CLOSE ERROR]", e.message);
      return reply("⚠️ Could not close group. Make me admin first.");
    }
  }
};
