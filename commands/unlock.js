function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
      if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

module.exports = {
  name: "unlock",
  aliases: ["unlockgroup", "groupunlock", "unlockinfo", "unlockgc"],
  desc: "Unlock group info - everyone can change group name/photo/desc",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    // FIX: Admin check - digits on BOTH sides
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(me);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can unlock the group.");
    }

    // UPGRADE: Bot admin check before trying
    if (!botAdmin) {
      return reply("⚠️ I am not admin in this group. Make me admin first, then use .unlock");
    }

    // UPGRADE: .unlock status - check current state without changing
    if ((args[0] || "").toLowerCase() === "status") {
      const isLocked = metadata?.restrict === true;
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔓 *GROUP INFO STATUS*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata?.subject || "Group"}*
┃ ╼⟡  🧸 Group info setting
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Info Edit: ${isLocked ? "🔒 LOCKED - Only admins" : "🔓 UNLOCKED - Everyone"}
┃ ├╼⟡ Bot Admin: YES ✅
┃ ├╼⟡ You Admin: ${isSenderAdmin ? "YES ✅" : "NO ❌"}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ .lock = Only admins can edit
┃ ├╼⟡ .unlock = Everyone can edit
┗━━━━━━━━━━━━━━━━━❍`);
    }

    try {
      await sock.groupSettingUpdate(chat, "unlocked");
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔓 *GROUP INFO UNLOCKED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata?.subject || "Group"}*
┃ ╼⟡  🧸 Group info unlocked
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Status: 🔓 UNLOCKED
┃ ├╼⟡ Everyone can change group name, photo and description now
┃ ├╼⟡ Unlocked by: @${me}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Use .lock to lock it again
┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[UNLOCK ERROR]", e.message);
      return reply("⚠️ Could not unlock group. Make me admin first.");
    }
  }
};
