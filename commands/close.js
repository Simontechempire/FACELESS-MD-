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

// Parse 10s, 5m, 1h, 2d -> ms
function parseDuration(str) {
  if (!str) return 0;
  const m = String(str).toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!m) return 0;
  const n = parseInt(m[1]);
  const mult = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return n * mult[m[2]];
}

module.exports = {
  name: "close",
  aliases: ["closegroup", "groupclose", "lock", "closegc"],
  desc: "Close group - only admins can send messages",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, isOwner, config, reply, sock, m }) => {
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
      return reply("⛔ Only group admins and bot owners can close the group.");
    }

    // UPGRADE: Bot must be admin to close
    if (!botAdmin) {
      return reply("⚠️ I am not admin in this group. Make me admin first, then use .close");
    }

    // UPGRADE: Timed close - .close 10m, .close 1h, .close 30s
    const durationStr = args[0] || "";
    const durationMs = parseDuration(durationStr);
    const reason = args.slice(durationMs ? 1 : 0).join(" ") || "";

    try {
      await sock.groupSettingUpdate(chat, "announcement");

      // If timed, schedule auto-open
      if (durationMs > 0) {
        setTimeout(async () => {
          try {
            await sock.groupSettingUpdate(chat, "not_announcement");
            await sock.sendMessage(chat, {
              text: `🔓 *GROUP AUTO-OPENED*\n\nClosed for ${durationStr} has ended.\nEveryone can send messages now.`
            });
          } catch {}
        }, durationMs);

        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔒 *GROUP CLOSED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata?.subject || "Group"}*
┃ ╼⟡  🧸 Group closed temporarily
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Duration: ${durationStr}
┃ ├╼⟡ Auto-open: After ${durationStr}
┃ ├╼⟡ Reason: ${reason || "No reason"}
┃ ├╼⟡ Closed by: @${me}
┃ ├╼⟡ Only admins can send messages now
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Use .open to open early
┗━━━━━━━━━━━━━━━━━❍`);
      }

      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔒 *GROUP CLOSED*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata?.subject || "Group"}*
┃ ╼⟡  🧸 Group closed
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Status: 🔒 CLOSED
┃ ├╼⟡ Only admins can send messages now
┃ ├╼⟡ Closed by: @${me}
┃ ├╼⟡ Reason: ${reason || "No reason"}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Use .open to open it again
┗━━━━━━━━━━━━━━━━━❍`);
    } catch (e) {
      console.log("[CLOSE ERROR]", e.message);
      return reply("⚠️ Could not close group. Make me admin first.");
    }
  }
};
