// ===== setname.js =====
function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "setname",
  aliases: ["setsubject", "rename"],
  desc: "Change group name",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, reply, sock, isOwner, config }) => {
    if (!from.endsWith("@g.us")) return reply("❌ Groups only.");
    if (!args.length) return reply("❌ Usage: `.setname New Name`");

    const newName = args.join(" ").trim();
    if (newName.length > 100) return reply("❌ Name too long. Max 100 characters.");

    // --- Admin checks ---
    let metadata;
    try { metadata = await sock.groupMetadata(from); }
    catch { return reply("⚠️ Could not load group info. Try again."); }

    const senderDigits = digits(sender);
    const senderP = metadata.participants.find(x => digits(x.id) === senderDigits);
    const isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));

    const botDigits = digits(sock.user?.id);
    const botP = metadata.participants.find(x => digits(x.id) === botDigits);
    const isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));

    const isMainOwner = (config?.mainOwner || []).map(digits).includes(senderDigits);
    if (!isSenderAdmin && !isOwner && !isMainOwner) {
      return reply("⛔ Only group admins and bot owner can change group name.");
    }
    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot change name. Make me admin first.");
    }

    try {
      await sock.groupUpdateSubject(from, newName);
      return reply(`✅ Group name changed to: ${newName}`);
    } catch (e) {
      console.log("[SETNAME ERROR]", e?.message || e);
      return reply("⚠️ Could not change name. Make sure I am admin and try again.");
    }
  }
};
