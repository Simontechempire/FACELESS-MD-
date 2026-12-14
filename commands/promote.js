function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

module.exports = {
  name: "promote",
  aliases: ["makeadmin", "addadmin", "admin"],
  desc: "Promote member to admin",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");

    const senderDigits = digits(sender);
    const owners = normList(config?.mainOwner);
    const isMainOwner = owners.includes(senderDigits);

    // --- Metadata once ---
    let metadata;
    try { metadata = await sock.groupMetadata(chat); }
    catch { return reply("⚠️ Could not load group info. Try again."); }

    // --- Sender admin check ---
    const senderP = metadata.participants.find(p => digits(p.id) === senderDigits);
    const isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));
    if (!isSenderAdmin && !isOwner && !isMainOwner) {
      return reply("⛔ Only group admins and bot owner can promote.");
    }

    // --- Bot admin check ---
    const botDigits = digits(sock.user?.id);
    const botP = metadata.participants.find(p => digits(p.id) === botDigits);
    const isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));
    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot promote. Make me admin first.");
    }

    // --- Get targets: mention / reply / number ---
    let targetDigitsList = [];
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};

    if (ctx.mentionedJid?.length) {
      for (const j of ctx.mentionedJid) targetDigitsList.push(digits(j));
    }
    if (ctx.participant) targetDigitsList.push(digits(ctx.participant));
    if (args[0] && !targetDigitsList.length) targetDigitsList.push(digits(args[0]));

    // Remove duplicates
    targetDigitsList = [...new Set(targetDigitsList.filter(Boolean))];
    if (!targetDigitsList.length) {
      return reply("❌ Usage:\n.promote @user\n.promote 2348012345678\nReply to user + .promote");
    }

    // --- Validate each target, use REAL .id ---
    const validTargets = [];
    const skipped = [];

    for (const td of targetDigitsList) {
      const targetP = metadata.participants.find(p => digits(p.id) === td);
      if (!targetP) { skipped.push(`${td} - not in group`); continue; }
      if (td === botDigits) { skipped.push(`${td} - bot is already admin`); continue; }
      if (targetP.admin === "admin" || targetP.admin === "superadmin") { skipped.push(`${td} - already admin`); continue; }
      validTargets.push(targetP.id); // REAL JID / LID
    }

    if (!validTargets.length) {
      return reply(`❌ No one to promote.\n${skipped.join("\n")}`);
    }

    try {
      await sock.groupParticipantsUpdate(chat, validTargets, "promote");

      let msg = `✅ Promoted ${validTargets.length} user(s) to admin.`;
      if (skipped.length) msg += `\n⚠️ Skipped:\n${skipped.join("\n")}`;
      return reply(msg);
    } catch (e) {
      console.log("[PROMOTE ERROR]", e?.message || e);
      return reply("⚠️ Could not promote. Make sure I am admin and try again.");
    }
  }
};
