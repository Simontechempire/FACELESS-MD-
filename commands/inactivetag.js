const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function loadActivity(botId, groupId) {
  try {
    const file = path.join("./database", `activity_${botId}.json`);
    if (!fs.existsSync(file)) return {};
    const db = JSON.parse(fs.readFileSync(file, "utf8"));
    return db[groupId] || {};
  } catch { return {}; }
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

function formatLastSeen(ts) {
  if (!ts) return "Never";
  const diff = Date.now() - ts;
  const d = Math.floor(diff / (24 * 60 * 60 * 1000));
  if (d >= 1) return `${d}d ago`;
  const h = Math.floor(diff / (60 * 60 * 1000));
  if (h >= 1) return `${h}h ago`;
  const m = Math.floor(diff / (60 * 1000));
  return `${m}m ago`;
}

module.exports = {
  name: "inactivetag",
  aliases: ["inactivet", "inactivemembers", "ghostmembers", "inactive"],
  desc: "Tag members inactive for X+ days",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides
    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    // UPGRADE: .inactivetag 14 / 30 + message
    // Examples: .inactivetag 14, .inactivetag 30 Where are you?, .inactivetag Hello
    let days = 7;
    let msgText = args.join(" ");
    if (args[0] && /^\d+$/.test(args[0])) {
      days = Math.min(parseInt(args[0]), 90);
      if (days < 1) days = 1;
      msgText = args.slice(1).join(" ");
    }
    if (!msgText) msgText = `Where are you? Group misses you - inactive ${days}+ days`;

    const botId = digits(number);
    const activity = loadActivity(botId, chat);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const botJidDigits = digits(sock.user?.id);

    // UPGRADE: Sort by longest inactive first, exclude bot
    const inactive = metadata.participants
      .filter(p => {
        const id = digits(p.id);
        if (id === botJidDigits) return false;
        const last = activity[id] || activity[p.id] || 0;
        return last < cutoff;
      })
      .sort((a, b) => {
        const la = activity[digits(a.id)] || 0;
        const lb = activity[digits(b.id)] || 0;
        return la - lb; // oldest first
      });

    if (!inactive.length) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔴 *INACTIVE TAG*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Everyone is active! No inactive members in last ${days} days.
┃ ├╼⟡ Try: .inactivetag 30 for longer period
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // UPGRADE: Chunking - 40 per message
    const CHUNK = 40;
    const chunks = [];
    for (let i = 0; i < inactive.length; i += CHUNK) chunks.push(inactive.slice(i, i + CHUNK));

    for (let ci = 0; ci < chunks.length; ci++) {
      const chunk = chunks[ci];
      const members = chunk.map(p => digits(p.id) + "@s.whatsapp.net");
      const names = chunk.map(p => {
        const last = activity[digits(p.id)] || 0;
        return `@${digits(p.id)} (${formatLastSeen(last)})`;
      }).join("\n┃ ├╼⟡ ");

      const header = chunks.length > 1
        ? `🔴 *INACTIVE TAG* (${ci + 1}/${chunks.length})`
        : `🔴 *INACTIVE TAG*`;

      const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ ${header}
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${msgText}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Inactive: ${inactive.length}/${metadata.participants.length} in last ${days}d
┃ ├╼⟡ Showing: ${chunk.length}
┃ ├╼⟡ ${names}
┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(chat, { text: msg, mentions: members }, { quoted: ci === 0 ? m : undefined });
      if (ci < chunks.length - 1) await new Promise(r => setTimeout(r, 800));
    }
  }
};
