// ===== setdesc.js =====
function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: "setdesc",
  aliases: ["setdescription"],
  desc: "Change group description",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, reply, sock, isOwner, config }) => {
    if (!from.endsWith("@g.us")) return reply("❌ Groups only.");
    if (!args.length) return reply("❌ Usage: `.setdesc New Description`");

    const newDesc = args.join(" ").trim();
    if (newDesc.length > 2048) return reply("❌ Description too long. Max 2048 characters.");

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
      return reply("⛔ Only group admins and bot owner can change group description.");
    }
    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot change description. Make me admin first.");
    }

    try {
      await sock.groupUpdateDescription(from, newDesc);
      return reply("✅ Group description updated.");
    } catch (e) {
      console.log("[SETDESC ERROR]", e?.message || e);
      return reply("⚠️ Could not change description. Make sure I am admin and try again.");
    }
  }
};
