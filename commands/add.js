const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(list) { if (!Array.isArray(list)) return []; return list.map(x => digits(x)); }
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt); add(m?.participant); add(m?.participantAlt);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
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
function exemptFile(botId, groupId) { return path.join("./database", `inactivetag_exempt_${botId}_${groupId.replace(/[^0-9]/g, "")}.json`); }
function loadExempt(botId, groupId) {
  try { const f = exemptFile(botId, groupId); if (!fs.existsSync(f)) return []; return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return []; }
}
function saveExempt(botId, groupId, list) {
  try { const dir = path.join("./database"); if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(exemptFile(botId, groupId), JSON.stringify([...new Set(list.map(digits))], null, 2)); } catch {}
}
async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) { if (p.admin === "admin" || p.admin === "superadmin") { for (const id of getAllParticipantIds(p)) admins.add(id); } }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}
module.exports = {
  name: "add",
  aliases: ["addexempt", "addex"],
  desc: "Add user to inactive exempt list",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] }; // NO hardcoded number
    if (!number) number = digits(sock.user?.id);
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // ===== WHO FIT USE AM: Group Admin + Paired Owner + Main Owner =====
    let metadata = null; let isSenderAdmin = false;
    if (m?.isAdmin === true) { isSenderAdmin = true; }
    else {
      const res = await getAdmins(sock, chat); metadata = res.metadata;
      const senderIds = getAllSenderIds(m, sender);
      for (const id of senderIds) if (res.admins.has(id)) isSenderAdmin = true;
      if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) {
        return reply(`⛔ Only group admins and bot owners can use this.\n\n🔍 Debug:\nYour IDs: ${[...senderIds].join(", ")}\nAdmins: ${[...res.admins].slice(0,5).join(", ")}...`);
      }
    }
    if (!metadata) { try { metadata = await sock.groupMetadata(chat); } catch { metadata = null; } }
    if (!metadata) return reply("❌ Could not load group info. Try again.");
    const botId = digits(number);
    let rawIds = [];
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    const mentioned = ctx.mentionedJid || [];
    for (const jid of mentioned) rawIds.push(digits(jid));
    if (ctx.participant) rawIds.push(digits(ctx.participant));
    if (ctx.participantAlt) rawIds.push(digits(ctx.participantAlt));
    for (const a of args) { const d = digits(a); if (d.length >= 7) rawIds.push(d); }
    const rawTargets = [...new Set(rawIds.filter(Boolean))];
    if (!rawTargets.length) return reply("❌ Usage: `.add @user`\nReply to user or tag them.");
    let exempt = loadExempt(botId, chat); let added = 0; let skipped = [];
    for (const t of rawTargets) {
      const inGroup = metadata.participants.find(p => getAllParticipantIds(p).has(t));
      if (!inGroup) { skipped.push(`${t} - not in group`); continue; }
      const allIds = [...getAllParticipantIds(inGroup)];
      const canonical = digits(inGroup.id) || t;
      let already = allIds.some(id => exempt.includes(id));
      if (already) { skipped.push(`@${canonical} - already exempt`); continue; }
      for (const id of allIds) if (id) exempt.push(id);
      added++;
    }
    saveExempt(botId, chat, exempt);
    let msg = `✅ Added ➕ ${added} user(s) to exempt list.\nThey will NOT be tagged as inactive.\n\nTotal exempt: ${exempt.length}`;
    if (skipped.length) msg += `\n⚠️ Skipped:\n${skipped.join("\n")}`;
    return reply(msg);
  }
};
