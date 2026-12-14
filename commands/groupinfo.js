const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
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

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, metadata } = await getAdmins(sock, chat);
    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const total = metadata.participants.length;
    const adminCount = admins.size;
    const memberCount = total - adminCount;
    const owner = metadata.owner ? `@${digits(metadata.owner)}` : "Unknown";
    const ownerMention = metadata.owner ? [metadata.owner] : [];

    // Admin list
    const adminList = metadata.participants
      .filter(p => p.admin === "admin" || p.admin === "superadmin")
      .map(p => `@${digits(p.id)} (${p.admin === "superadmin" ? "Creator" : "Admin"})`)
      .join("\n┃ ├╼⟡ ");

    const creation = metadata.creation ? formatDate(metadata.creation) : "Unknown";
    const desc = metadata.desc || "No description";
    const descId = metadata.descId ? digits(metadata.descId) : "";
    const restrict = metadata.restrict ? "Only Admins" : "All Members";
    const announce = metadata.announce ? "Only Admins (Announce)" : "All Members";

    const msg = `┏━━━━━━━━━━━━━━━━━❍
┃ ℹ️ *GROUP INFO*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ ID: ${metadata.id}
┃ ╼⟡ Created: ${creation}
┃ ╼⟡ Creator: ${owner}
┃ ╼⟡ Description: ${desc}
┗━━━━━━━━━━━━━━━━━❍
┃ 👥 *MEMBERS*
┃ ╼⟡ Total: ${total}
┃ ├╼⟡ Admins: ${adminCount}
┃ ├╼⟡ Members: ${memberCount}
┗━━━━━━━━━━━━━━━━━❍
┃ ⚙️ *SETTINGS*
┃ ╼⟡ Send Message: ${announce}
┃ ├╼⟡ Edit Group: ${restrict}
┗━━━━━━━━━━━━━━━━━❍
┃ 👑 *ADMINS*
┃ ├╼⟡ ${adminList || "None"}
┗━━━━━━━━━━━━━━━━━❍`;

    return sock.sendMessage(chat, { text: msg, mentions: ownerMention }, { quoted: m });
  }
};
