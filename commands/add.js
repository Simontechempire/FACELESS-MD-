const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

// Get EVERY possible ID for sender - JID + LID + Alt
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender);
  add(m?.sender);
  add(m?.key?.participant);
  add(m?.key?.participantAlt);
  add(m?.key?.remoteJidAlt);
  add(m?.participant);
  add(m?.participantAlt);
  return ids;
}

// Get EVERY ID for a participant - so LID tag go still match phone member
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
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
function saveExempt(botId, groupId, list) {
  try {
    const dir = path.join("./database");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(exemptFile(botId, groupId), JSON.stringify([...new Set(list.map(digits))], null, 2));
  } catch {}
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

module.exports = {
  name: "add",
  aliases: ["addexempt", "addex"],
  desc: "Add user to inactive exempt list",
  category: "Group",
  ownerOnly: false,

  // Supports BOTH: execute(sock,m,ctx) and execute({sock,m,args...})
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];
    if (!number) number = digits(sock.user?.id);

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // ===== ADMIN CHECK - 3 LAYERS, NO FALSE "NOT ADMIN" =====
    let metadata = null;
    let isSenderAdmin = false;
    // Layer 1: Trust connection.js - it already checked admin correctly
    if (m?.isAdmin === true) {
      isSenderAdmin = true;
    } else {
      // Layer 2: Robust LID/JID check
      const res = await getAdmins(sock, chat);
      metadata = res.metadata;
      const senderIds = getAllSenderIds(m, sender);
      for (const id of senderIds) if (res.admins.has(id)) isSenderAdmin = true;
      // Layer 3: Owner check with ALL IDs
      const owners = normList(config?.mainOwner);
      const isOwnerById = [...senderIds].some(id => owners.includes(id) || digits("239166265317") === id);
      const finalIsOwner = isOwner || isOwnerById;
      if (!isSenderAdmin && !finalIsOwner) {
        return reply(`⛔ Only group admins and bot owners can use this.\n\n🔍 Debug:\nYour IDs: ${[...senderIds].join(", ")}\nAdmins: ${[...res.admins].slice(0,5).join(", ")}...`);
      }
    }
    if (!metadata) {
      try { metadata = await sock.groupMetadata(chat); } catch { metadata = null; }
    }
    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const botId = digits(number);

    // GET TARGETS - mention / reply / number - handle LID too
    let rawIds = [];
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    const mentioned = ctx.mentionedJid || [];
    for (const jid of mentioned) rawIds.push(digits(jid));
    if (ctx.participant) rawIds.push(digits(ctx.participant));
    // Also check participantAlt in reply
    if (ctx.participantAlt) rawIds.push(digits(ctx.participantAlt));
    for (const a of args) {
      const d = digits(a);
      if (d.length >= 7) rawIds.push(d);
    }
    const rawTargets = [...new Set(rawIds.filter(Boolean))];

    if (!rawTargets.length) return reply("❌ Usage: `.add @user`\nReply to user or tag them.");

    // FIX: Map LID -> real participant. Check ALL participant IDs, not just p.id
    let exempt = loadExempt(botId, chat);
    let added = 0;
    let skipped = [];

    for (const t of rawTargets) {
      // Find participant where ANY of their IDs match t
      const inGroup = metadata.participants.find(p => getAllParticipantIds(p).has(t));
      if (!inGroup) { skipped.push(`${t} - not in group`); continue; }
      // Save under ALL their IDs, so inactivetag go find am no matter which ID e use
      const allIds = [...getAllParticipantIds(inGroup)];
      const canonical = digits(inGroup.id) || t; // main ID
      let already = allIds.some(id => exempt.includes(id));
      if (already) { skipped.push(`@${canonical} - already exempt`); continue; }
      // Add canonical + LID + phone so exempt check never miss
      for (const id of allIds) if (id) exempt.push(id);
      added++;
    }
    saveExempt(botId, chat, exempt);

    let msg = `✅ Added ➕ ${added} user(s) to exempt list.\nThey will NOT be tagged as inactive.\n\nTotal exempt: ${exempt.length}`;
    if (skipped.length) msg += `\n⚠️ Skipped:\n${skipped.join("\n")}`;
    return reply(msg);
  }
};
