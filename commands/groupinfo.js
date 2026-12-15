function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of getAllParticipantIds(p)) admins.add(id);
      }
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}
function formatDate(ts) {
  if (!ts) return "Unknown";
  const d = new Date(ts * 1000);
  return d.toLocaleString("en-NG", { timeZone: "Africa/Lagos" });
}

module.exports = {
  name: "groupinfo",
  aliases: ["ginfo", "gcinfo", "group", "infogroup"],
  desc: "Show group info",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, metadata } = await getAdmins(sock, chat);
    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const total = metadata.participants.length;
    const adminPs = metadata.participants.filter(p => p.admin === "admin" || p.admin === "superadmin");
    const adminCount = adminPs.length;
    const memberCount = total - adminCount;

    // FIX: Owner - use real JID, not just digits
    const ownerP = metadata.owner ? metadata.participants.find(p => getAllParticipantIds(p).has(digits(metadata.owner))) : null;
    const ownerJid = ownerP?.id || metadata.owner || null;
    const owner = ownerJid ? `@${digits(ownerJid)}` : "Unknown";
    const ownerMention = ownerJid ? [ownerJid] : [];

    // FIX: Admin list - use real JIDs for mentions, show phone/LID correctly
    const adminMentions = [];
    const adminList = adminPs.map(p => {
      adminMentions.push(p.id); // Real JID - @lid or @s.whatsapp.net
      return `@${digits(p.id)} (${p.admin === "superadmin" ? "Creator" : "Admin"})`;
    }).join("\n┃ ├╼⟡ ");

    const creation = metadata.creation ? formatDate(metadata.creation) : "Unknown";
    const desc = metadata.desc || "No description";
    const restrict = metadata.restrict ? "Only Admins" : "All Members";
    const announce = metadata.announce ? "Only Admins (Announce)" : "All Members";

    // FIX: Check if bot is admin - LID safe
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    let botAdmin = false;
    for (const p of adminPs) { const pIds = getAllParticipantIds(p); for (const b of botIds) if (b && pIds.has(b)) botAdmin = true; }

    const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ ℹ️ *GROUP INFO*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ ID: ${metadata.id}\n┃ ╼⟡ Created: ${creation}\n┃ ╼⟡ Creator: ${owner}\n┃ ╼⟡ Description: ${desc}\n┗━━━━━━━━━━━━━━━━━❍\n┃ 👥 *MEMBERS*\n┃ ╼⟡ Total: ${total}\n┃ ├╼⟡ Admins: ${adminCount}\n┃ ├╼⟡ Members: ${memberCount}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ⚙️ *SETTINGS*\n┃ ╼⟡ Send Message: ${announce}\n┃ ├╼⟡ Edit Group: ${restrict}\n┗━━━━━━━━━━━━━━━━━❍\n┃ 👑 *ADMINS*\n┃ ├╼⟡ ${adminList || "None"}\n┗━━━━━━━━━━━━━━━━━❍`;

    return sock.sendMessage(chat, { text: msg, mentions: [...adminMentions, ...ownerMention] }, { quoted: m });
  }
};
