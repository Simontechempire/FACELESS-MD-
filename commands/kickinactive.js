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

function exemptFile(botId, groupId) {
  return path.join("./database", `inactivetag_exempt_${botId}_${groupId.replace(/[^0-9]/g, "")}.json`);
}

function loadExempt(botId, groupId) {
  try {
    const file = exemptFile(botId, groupId);
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return []; }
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
  name: "kickinactive",
  aliases: ["kickinactivemembers", "kickghost", "removeghost"],
  desc: "Kick members inactive for X+ days",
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

    const botJidDigits = digits(sock.user?.id);
    const isBotAdmin = admins.has(botJidDigits);
    if (!isBotAdmin) return reply("❌ Bot must be admin to kick members.");

    // UPGRADE: .kickinactive 30
    // Examples: .kickinactive 30, .kickinactive 14
    let days = 30;
    if (args[0] && /^\d+$/.test(args[0])) {
      days = Math.min(parseInt(args[0]), 90);
      if (days < 1) days = 1;
    }

    const botId = digits(number);
    const activity = loadActivity(botId, chat);
    const exempt = loadExempt(botId, chat);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;

    // UPGRADE: Sort by longest inactive first, exclude bot + admins + exempt
    const inactive = metadata.participants
      .filter(p => {
        const id = digits(p.id);
        if (id === botJidDigits) return false;
        if (p.admin === "admin" || p.admin === "superadmin") return false;
        if (exempt.includes(id)) return false;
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
┃ 🔴 *KICK INACTIVE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Everyone is active! No inactive members in last ${days} days.
┃ ├╼⟡ Try: .kickinactive 14 for shorter period
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // UPGRADE: Real kick - 5 per batch, 1s delay
    let kicked = 0;
    let failed = 0;
    for (const p of inactive) {
      try {
        await sock.groupParticipantsUpdate(chat, [p.id], "remove");
        kicked++;
      } catch { failed++; }
      await new Promise(r => setTimeout(r, 1000));
    }

    return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🔴 *KICK INACTIVE*
┃
┗━━━━━━━━━━━━━━━━━❍
┃✧ *${metadata.subject}*
┃ ╼⟡ Inactive: ${inactive.length} in last ${days}d
┃ ├╼⟡ Kicked: ${kicked}
┃ ├╼⟡ Failed: ${failed}
┃ ├╼⟡ Admins + Exempt skipped
┗━━━━━━━━━━━━━━━━━❍`);
  }
};
