function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

module.exports = {
  name: "demote",
  aliases: ["removeadmin", "unadmin"],
  desc: "Demote admin to member",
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

    // --- Sender admin check (FIX: digits vs digits) ---
    const senderP = metadata.participants.find(p => digits(p.id) === senderDigits);
    const isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));
    if (!isSenderAdmin && !isOwner && !isMainOwner) {
      return reply("⛔ Only group admins and bot owner can demote.");
    }

    // --- Bot admin check ---
    const botDigits = digits(sock.user?.id);
    const botP = metadata.participants.find(p => digits(p.id) === botDigits);
    const isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));
    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot demote. Make me admin first.");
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
      return reply("❌ Usage:\n.demote @user\n.demote 2348012345678\nReply to user + .demote");
    }

    // --- Validate each target, use REAL .id ---
    const validTargets = [];
    const skipped = [];

    for (const td of targetDigitsList) {
      const targetP = metadata.participants.find(p => digits(p.id) === td);
      if (!targetP) { skipped.push(`${td} - not in group`); continue; }
      if (td === botDigits) { skipped.push(`${td} - cannot demote bot`); continue; }
      if (td === senderDigits && !isOwner && !isMainOwner) { skipped.push(`${td} - cannot demote yourself`); continue; }
      if (owners.includes(td)) { skipped.push(`${td} - cannot demote Main Owner`); continue; }
      if (targetP.admin === "superadmin") { skipped.push(`${td} - cannot demote group creator`); continue; }
      if (targetP.admin !== "admin") { skipped.push(`${td} - not an admin`); continue; }
      validTargets.push(targetP.id); // REAL JID / LID
    }

    if (!validTargets.length) {
      return reply(`❌ No one to demote.\n${skipped.join("\n")}`);
    }

    try {
      await sock.groupParticipantsUpdate(chat, validTargets, "demote");

      let msg = `✅ Demoted ${validTargets.length} user(s).`;
      if (skipped.length) msg += `\n⚠️ Skipped:\n${skipped.join("\n")}`;
      return reply(msg);
    } catch (e) {
      console.log("[DEMOTE ERROR]", e?.message || e);
      return reply("⚠️ Could not demote. Make sure I am admin and target is not creator.");
    }
  }
};
