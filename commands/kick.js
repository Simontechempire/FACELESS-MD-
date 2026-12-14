function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

module.exports = {
  name: "kick",
  aliases: ["remove", "k","🫴"],
  desc: "Kick a member from group",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, m, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    const senderDigits = digits(sender);
    const owners = normList(config?.mainOwner);
    const isMainOwner = owners.includes(senderDigits);

    // --- Get group metadata ONCE ---
    let metadata;
    try {
      metadata = await sock.groupMetadata(chat);
    } catch {
      return reply("⚠️ Could not load group info. Try again.");
    }

    // --- Find sender + bot by DIGITS (fix #1) ---
    const senderP = metadata.participants.find(x => digits(x.id) === senderDigits);
    const isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));

    const botDigits = digits(sock.user?.id);
    const botP = metadata.participants.find(x => digits(x.id) === botDigits);
    const isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));

    const authorised = isSenderAdmin || isOwner || isMainOwner;
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can kick members.");
    }

    if (!isBotAdmin) {
      return reply("⚠️ I am not admin, so I cannot kick. Make me admin first.");
    }

    // --- Get target ---
    let targetDigits = null;
    const ctx = m.message?.extendedTextMessage?.contextInfo;

    // 1. Reply
    if (ctx?.participant) targetDigits = digits(ctx.participant);
    // 2. Mention - contextInfo OR extendedTextMessage mentionedJid OR message mentions
    if (!targetDigits && ctx?.mentionedJid?.length) targetDigits = digits(ctx.mentionedJid[0]);
    if (!targetDigits && m.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      targetDigits = digits(m.message.extendedTextMessage.contextInfo.mentionedJid[0]);
    }
    // 3. Number
    if (!targetDigits && args[0]) targetDigits = digits(args[0]);

    if (!targetDigits) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 👢 *KICK*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Usage:\n┃ ├╼⟡ .kick @user\n┃ ├╼⟡ .kick 2348012345678\n┃ ├╼⟡ Reply to user message + .kick\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    // Cannot kick self / bot / owner
    if (targetDigits === botDigits) return reply("❌ I cannot kick myself.");
    if (targetDigits === senderDigits && !isOwner && !isMainOwner) return reply("❌ You cannot kick yourself.");
    if (owners.includes(targetDigits)) return reply("❌ You cannot kick the Main Owner.");

    // --- Find REAL participant (fix #2 - use real .id, not phone + @s.whatsapp.net) ---
    const targetP = metadata.participants.find(x => digits(x.id) === targetDigits);
    if (!targetP) return reply("❌ That user is not in this group.");

    const isTargetAdmin = !!(targetP.admin === "admin" || targetP.admin === "superadmin");
    if (isTargetAdmin && !isOwner && !isMainOwner) {
      return reply("⛔ You cannot kick another admin. Only bot owner can kick an admin.");
    }

    // If target is admin and you ARE owner, still try - WhatsApp allows owner to kick admin if bot is admin
    const reason = args.slice(1).join(" ") || "No reason given";
    const targetJid = targetP.id; // <-- REAL JID / LID, this is the fix

    try {
      await sock.groupParticipantsUpdate(chat, [targetJid], "remove");

      await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 👢 *KICKED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *FACELESS X MD*\n┃ ╼⟡  🧸 User removed\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${targetDigits}\n┃ ├╼⟡ Kicked by: @${senderDigits}\n┃ ├╼⟡ Reason: ${reason}\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [targetJid, senderP?.id || senderDigits + "@s.whatsapp.net"]
      });
    } catch (e) {
      console.log("[KICK ERROR]", e?.message || e);
      return reply("⚠️ Could not kick user.\nMake sure:\n1. I am admin\n2. Target is not super-admin / creator\n3. Try again in 5 sec");
    }
  }
};
