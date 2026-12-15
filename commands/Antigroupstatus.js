const fs = require("fs");
const path = require("path");
const DIR = "./database";

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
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
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

function getFile(botId) { return path.join(DIR, `antigroupstatus_${botId}.json`); }
function load(botId) { try { const f = getFile(botId); if (!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; } }
function save(botId, data) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2)); }
function getWarnFile(botId) { return path.join(DIR, `ags_warn_${botId}.json`); }
function loadWarn(botId) { try { if (!fs.existsSync(getWarnFile(botId))) return {}; return JSON.parse(fs.readFileSync(getWarnFile(botId), "utf8")); } catch { return {}; } }
function saveWarn(botId, data) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(getWarnFile(botId), JSON.stringify(data, null, 2)); }

async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set(); let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        for (const pid of pIds) if (botIds.has(pid)) botAdmin = true;
      }
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}
function getText(m) {
  return m.message?.conversation || m.message?.extendedTextMessage?.text || m.message?.imageMessage?.caption || m.message?.videoMessage?.caption || m.message?.documentMessage?.caption || "";
}
function isGroupStatusMessage(text, m) {
  const t = String(text || "").toLowerCase();
  if (!t && !m.message) return false;
  if (t.includes("chat.whatsapp.com/")) return true;
  if (t.includes("whatsapp.com/channel/")) return true;
  const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || {};
  if (ctx.isForwarded && ctx.forwardingScore >= 1) {
    if (t.includes("status") || t.includes("view once") || m.message?.viewOnceMessageV2 || m.message?.viewOnceMessage) return true;
  }
  if (ctx.mentionedJid?.length && t.includes("status")) return true;
  if ((m.message?.viewOnceMessage || m.message?.viewOnceMessageV2 || m.message?.viewOnceMessageV2Extension) && ctx.isForwarded) return true;
  return false;
}

let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          const sender = m.key.participant || from;
          const senderIds = getSenderIds(m, sender);
          const senderDigits = digits(sender);
          const botId = digits(sock.user?.id);
          const db = load(botId);
          const setting = db[from];
          if (!setting?.enabled) continue;
          const text = getText(m);
          if (!isGroupStatusMessage(text, m)) continue;
          const { admins, botAdmin } = await getGroupAdmins(sock, from);
          let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
          if (isAdmin) continue;
          if (isPairedOwner(sock, senderIds) || isMainOwner(senderIds, { mainOwner: [] })) continue;
          const mode = setting.mode || "delete";
          const isInvite = String(text).toLowerCase().includes("chat.whatsapp.com/");
          let deleted = false;
          if (botAdmin) { try { await sock.sendMessage(from, { delete: m.key }); deleted = true; } catch (e) { console.log(`[AGS-DELETE-FAIL] ${e.message}`); } }
          if (mode === "delete") {
            if (!deleted && !botAdmin) await sock.sendMessage(from, { text: `⚠️ Group link / status detected from @${senderDigits} but I need admin to delete it.`, mentions: [sender] }).catch(()=>{});
            continue;
          }
          if (mode === "warn" || mode === "kick") {
            const warns = loadWarn(botId); const key = `${from}_${senderDigits}`;
            warns[key] = (warns[key] || 0) + 1; saveWarn(botId, warns);
            if (mode === "warn") {
              await sock.sendMessage(from, { text: `⚠️ @${senderDigits} Group ${isInvite ? "link" : "status"} is not allowed here. Warn ${warns[key]}/3${deleted ? "" : " (could not delete - make me admin)"}`, mentions: [sender] }).catch(()=>{});
              if (warns[key] >= 3 && botAdmin) { try { await sock.groupParticipantsUpdate(from, [sender + "@s.whatsapp.net".includes("@") ? sender : senderDigits + "@s.whatsapp.net"], "remove"); } catch (e) { console.log(`[AGS-KICK-FAIL] ${e.message}`); } delete warns[key]; saveWarn(botId, warns); }
              continue;
            }
            if (mode === "kick") {
              if (botAdmin) { try { await sock.groupParticipantsUpdate(from, [sender], "remove"); } catch (e) { console.log(`[AGS-KICK-FAIL] ${e.message}`); } }
              await sock.sendMessage(from, { text: `🚫 @${senderDigits} kicked for posting group ${isInvite ? "link" : "status"}.`, mentions: [sender] }).catch(()=>{});
              continue;
            }
          }
        } catch (e) { console.log(`[AGS] ${e.message}`); }
      }
    } catch {}
  });
  console.log(`✅ ANTIGROUPSTATUS ENGINE ATTACHED`);
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard", "antigcstatus"],
  desc: "Anti group status guard - delete / warn / kick",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");
    let admins, botAdmin;
    if (m?.isAdmin === true) { const info = await getGroupAdmins(sock, chat); admins = info.admins; botAdmin = info.botAdmin; }
    else {
      const info = await getGroupAdmins(sock, chat); admins = info.admins; botAdmin = info.botAdmin;
      const senderIds = getSenderIds(m, sender);
      let isSenderAdmin = false; for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true;
      if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Only group admins and bot owners can configure this.");
    }
    const senderIdsForCheck = getSenderIds(m, sender);
    const youAdmin = m?.isAdmin === true || [...senderIdsForCheck].some(id => admins.has(id));
    const botId = digits(number || sock.user?.id);
    const db = load(botId);
    const action = (args[0] || "status").toLowerCase();
    const mode = (args[1] || "").toLowerCase();
    if (action === "on") {
      if (!["delete", "warn", "kick"].includes(mode)) return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Choose a mode:\n┃ ├╼⟡ .antigroupstatus on delete\n┃ ├╼⟡ .antigroupstatus on warn\n┃ ├╼⟡ .antigroupstatus on kick\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}\n┗━━━━━━━━━━━━━━━━━❍`);
      db[chat] = { enabled: true, mode, setBy: digits(sender), setAt: Date.now() }; save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS ON*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Mode: ${mode.toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin!"}\n┃ ├╼⟡ Admins are exempt\n┃ ├╼⟡ Set by: @${digits(sender)}\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if (action === "off") { db[chat] = { enabled: false, mode: db[chat]?.mode || "delete" }; save(botId, db); return reply("❌ Antigroupstatus disabled."); }
    if (action === "reset" || action === "resetwarn") {
      const warns = loadWarn(botId); let cleared = 0;
      for (const k of Object.keys(warns)) { if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; } }
      saveWarn(botId, warns); return reply(`✅ Cleared ${cleared} warn(s) in this group.`);
    }
    if (action === "status") {
      const setting = db[chat] || {}; const enabled = setting.enabled === true;
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${enabled ? "✅ ON" : "❌ OFF"}\n┃ ├╼⟡ Mode: ${(setting.mode || "not selected").toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Admin: ${youAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Owner: ${isOwner ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .antigroupstatus on delete\n┃ ├╼⟡ .antigroupstatus on warn\n┃ ├╼⟡ .antigroupstatus on kick\n┃ ├╼⟡ .antigroupstatus off\n┃ ├╼⟡ .antigroupstatus reset\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    return reply("❌ Use: .antigroupstatus on delete / warn / kick, off, status, reset");
  }
};
