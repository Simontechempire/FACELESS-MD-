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

async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

module.exports = {
  name: "activetag",
  aliases: ["activet", "onlinetag", "activemembers", "active"],
  desc: "Tag members active in last X days",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check - digits on BOTH sides, handles LID / : format
    const { admins, metadata } = await getGroupAdmins(sock, chat);
    const me = digits(sender);
    const isSenderAdmin = admins.has(me);

    if (!isSenderAdmin && !isOwner && !config.mainOwner.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    // UPGRADE: .activetag 1 / 3 / 7 / 30 + message
    // Examples: .activetag 1, .activetag 3 Hello everyone, .activetag Hello
    let days = 7;
    let msgText = args.join(" ");
    if (args[0] && /^\d+$/.test(args[0])) {
      days = Math.min(parseInt(args[0]), 30);
      if (days < 1) days = 1;
      msgText = args.slice(1).join(" ");
    }
    if (!msgText) msgText = `Active members in last ${days}d, come here`;

    const botId = digits(number);
    const activity = loadActivity(botId, chat);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const botJidDigits = digits(sock.user?.id);

    // UPGRADE: Sort by most recent first, exclude bot itself
    const active = metadata.participants
      .filter(p => {
        const id = digits(p.id);
        if (id === botJidDigits) return false;
        const last = activity[id] || activity[p.id] || 0;
        return last >= cutoff;
      })
      .sort((a, b) => {
        const la = activity[digits(a.id)] || 0;
        const lb = activity[digits(b.id)] || 0;
        return lb - la;
      });

    if (!active.length) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🟢 *ACTIVE TAG*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ No active members in last ${days} days.
┃ ├╼⟡ Bot tracks from when it joined / restarted.
┃ ├╼⟡ Send messages and try again later.
┃ ├╼⟡ Try: .activetag 30
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // WhatsApp max mentions per message ~ 50-100, split if too many
    const CHUNK = 40;
    const chunks = [];
    for (let i = 0; i < active.length; i += CHUNK) chunks.push(active.slice(i, i + CHUNK));

    for (let ci = 0; ci < chunks.length; ci++) {
      const chunk = chunks[ci];
      const members = chunk.map(p => digits(p.id) + "@s.whatsapp.net");
      const names = chunk.map(p => `@${digits(p.id)}`).join("\n┃ ├╼⟡ ");

      const header = chunks.length > 1
        ? `🟢 *ACTIVE TAG* (${ci + 1}/${chunks.length})`
        : `🟢 *ACTIVE TAG*`;

      const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ ${header}
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡  🧸 ${msgText}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Active: ${active.length}/${metadata.participants.length} in last ${days}d
┃ ├╼⟡ Showing: ${chunk.length}
┃ ├╼⟡ ${names}
┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(chat, { text: msg, mentions: members }, { quoted: ci === 0 ? m : undefined });
      if (ci < chunks.length - 1) await new Promise(r => setTimeout(r, 800));
    }
  }
};
