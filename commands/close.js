function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(list) { if (!Array.isArray(list)) return []; return list.map(x => digits(x)); }

// FIX: Get ALL IDs for a participant - id + lid + phoneNumber + jid
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
// PAIRED OWNER = sock.user.id | MAIN OWNER = config.mainOwner + env MAIN_OWNER
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    // FIX: Bot get ALL IDs - phone + LID + sock.user.lid
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    if (sock.user?.id) botIds.add(String(sock.user.id).split(":")[0].split("@")[0]);
    if (sock.user?.lid) botIds.add(String(sock.user.lid).split(":")[0].split("@")[0]);

    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p); // FIX: Check ALL IDs, not just p.id
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        // FIX: Bot admin = if ANY bot ID matches ANY participant ID
        for (const b of botIds) if (b && pIds.has(b)) botAdmin = true;
      }
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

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
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);

    // FIX: Sender admin - check ALL sender IDs (LID + phone)
    const senderIds = getAllSenderIds(m, sender);
    let isSenderAdmin = false;
    if (m?.isAdmin === true) isSenderAdmin = true;
    else { for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true; }

    const authorised = isSenderAdmin || isAnyOwner(sock, m, sender, config);
    if (!authorised) return reply("⛔ Only group admins and bot owners can close the group.");

    if (!botAdmin) return reply("⚠️ I am not admin in this group. Make me admin first, then use .close");

    const me = [...senderIds][0] || digits(sender);
    const senderP = metadata?.participants?.find(p => { const pIds = getAllParticipantIds(p); for (const id of senderIds) if (pIds.has(id)) return true; return false; });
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
            await sock.sendMessage(chat, { text: `🔓 *GROUP AUTO-OPENED*\n\nClosed for ${durationStr} has ended.\nEveryone can send messages now.` });
          } catch {}
        }, durationMs);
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
