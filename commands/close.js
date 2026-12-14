function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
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

    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    // FIX: Owner check - digits vs digits
    const authorised = isSenderAdmin || isOwner || normList(config?.mainOwner).includes(me);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can close the group.");
    }

    if (!botAdmin) {
      return reply("⚠️ I am not admin in this group. Make me admin first, then use .close");
    }

    // FIX: Get real JID for mention
    const senderP = metadata?.participants?.find(p => digits(p.id) === me);
    const senderJid = senderP?.id || (me + "@s.whatsapp.net");

    const durationStr = args[0] || "";
    const durationMs = parseDuration(durationStr);
    const reason = args.slice(durationMs ? 1 : 0).join(" ") || "";

    try {
      await sock.groupSettingUpdate(chat, "announcement");

      if (durationMs > 0) {
        setTimeout(async () => {
          try {
            await sock.groupSettingUpdate(chat, "not_announcement");
            await sock.sendMessage(chat, {
              text: `🔓 *GROUP AUTO-OPENED*\n\nClosed for ${durationStr} has ended.\nEveryone can send messages now.`
            });
          } catch {}
        }, durationMs);

        // FIX: Use sendMessage with mentions, not reply()
        return await sock.sendMessage(chat, {
          text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *GROUP CLOSED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Group closed temporarily\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Duration: ${durationStr}\n┃ ├╼⟡ Auto-open: After ${durationStr}\n┃ ├╼⟡ Reason: ${reason || "No reason"}\n┃ ├╼⟡ Closed by: @${me}\n┃ ├╼⟡ Only admins can send messages now\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .open to open early\n┗━━━━━━━━━━━━━━━━━❍`,
          mentions: [senderJid]
        });
      }

      return await sock.sendMessage(chat, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔒 *GROUP CLOSED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Group closed\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: 🔒 CLOSED\n┃ ├╼⟡ Only admins can send messages now\n┃ ├╼⟡ Closed by: @${me}\n┃ ├╼⟡ Reason: ${reason || "No reason"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .open to open it again\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [senderJid]
      });
    } catch (e) {
      console.log("[CLOSE ERROR]", e.message);
      return reply("⚠️ Could not close group. Make me admin first.");
    }
  }
};
