function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "lock",
  aliases: ["lockgroup", "grouplock", "lockinfo", "lockgc"],
  desc: "Lock group info - only admins can change group name/photo/desc",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let admins = new Set();
    let botAdmin = false;
    let metadata = null;
    const botId = digits(sock.user?.id);
    try {
      metadata = await sock.groupMetadata(chat);
      for (const p of metadata.participants) {
        const id = digits(p.id);
        if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
        if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
      }
    } catch {}

    const me = digits(sender);
    if (!admins.has(me) && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can lock the group.");
    }
    if (!botAdmin) return reply("⚠️ I am not admin in this group. Make me admin first, then use .lock");

    if ((args[0] || "").toLowerCase() === "status") {
      const isLocked = metadata?.restrict === true;
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *GROUP INFO STATUS*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Info Edit: ${isLocked ? "🔒 LOCKED - Only admins" : "🔓 UNLOCKED - Everyone"}\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    try {
      await sock.groupSettingUpdate(chat, "locked");
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *GROUP INFO LOCKED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Group info locked\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: 🔒 LOCKED\n┃ ├╼⟡ Only admins can change group name, photo and description now\n┃ ├╼⟡ Locked by: @${me}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .unlock to unlock it again\n┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[LOCK ERROR]", e.message);
      return reply("⚠️ Could not lock group. Make me admin first.");
    }
  }
};
