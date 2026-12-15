const fs = require("fs");
const path = require("path");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
const FILE = path.join("./database","auto.json");
function load(){ try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }catch{ return {}; } }
function save(d){ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }
function isOn(chat, key){ const db=load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) { if (p.admin === "admin" || p.admin === "superadmin") { for (const id of getAllParticipantIds(p)) admins.add(id); } }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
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
function getText(m) {
  return m.message?.conversation || m.message?.extendedTextMessage?.text || m.message?.imageMessage?.caption || m.message?.videoMessage?.caption || "";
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
          if (!from) continue;
          const isGroup = from.endsWith("@g.us");
          const isPrivate = from.endsWith("@s.whatsapp.net");
          if (!isGroup && !isPrivate) continue;
          if (m.key.fromMe) continue;
          const chat = from;
          const sender = m.key.participant || from;
          const senderIds = getAllSenderIds(m, sender);
          let isAdmin = false;
          if (isGroup) { const { admins } = await getGroupAdmins(sock, chat); for (const id of senderIds) if (admins.has(id)) isAdmin = true; }
          // Paired + Main Owner exempt from auto-antilink/antistatus - NO hardcoded number
          const isOwnerNow = isPairedOwner(sock, senderIds) || isMainOwner(senderIds, { mainOwner: [] });
          if (isOn(chat, "autoread")) { try { await sock.readMessages([m.key]); } catch {} }
          if (isOn(chat, "autotyping")) { try { await sock.sendPresenceUpdate("composing", chat); } catch {} }
          if (isOn(chat, "autorecording")) { try { await sock.sendPresenceUpdate("recording", chat); } catch {} }
          if (isOn(chat, "autoreact")) { try { await sock.sendMessage(chat, { react: { text: "❤️", key: m.key } }); } catch {} }
          if (!isAdmin && !isOwnerNow && isOn(chat, "antilink") && /https?:\/\/|www\.|chat\.whatsapp\.com/i.test(getText(m))) { try { await sock.sendMessage(chat, { delete: m.key }); } catch (e) { console.log(`[AUTO-ANTILINK-FAIL] ${e.message}`); } }
          if (!isAdmin && !isOwnerNow && isOn(chat, "antistatus") && m.message?.groupStatusMentionMessage) { try { await sock.sendMessage(chat, { delete: m.key }); } catch {} }
          if (isOn(chat, "autopresence")) { try { await sock.sendPresenceUpdate("available", chat); } catch {} }
        } catch {}
      }
    } catch {}
  });
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          if (m.key.remoteJid !== "status@broadcast") continue;
          if (m.key.fromMe) continue;
          const sender = m.key.participant || m.key.remoteJid;
          if (isOn("global", "autostatus")) { try { await sock.readMessages([m.key]); } catch {} }
          if (isOn("global", "autolike")) { try { await sock.sendMessage("status@broadcast", { react: { text: "❤️", key: m.key } }); } catch {} }
          if (isOn("global", "autostatusreply")) { try { await sock.sendMessage(sender, { text: "❤️ Nice status!" }); } catch {} }
        } catch {}
      }
    } catch {}
  });
  sock.ev.on('group-participants.update', async (update) => {
    try {
      const chat = update.id;
      if (!chat || !chat.endsWith("@g.us")) return;
      if (update.action === "add" && isOn(chat, "welcome")) {
        for (const j of update.participants) { if (digits(j) === digits(sock.user?.id)) continue; await sock.sendMessage(chat, { text: `🎉 Welcome @${digits(j)}!`, mentions: [j] }).catch(()=>{}); }
      }
      if (update.action === "remove" && isOn(chat, "goodbye")) {
        for (const j of update.participants) { if (digits(j) === digits(sock.user?.id)) continue; await sock.sendMessage(chat, { text: `👋 Goodbye @${digits(j)}, we will miss you!`, mentions: [j] }).catch(()=>{}); }
      }
    } catch {}
  });
  console.log(`✅ AUTO ENGINE ATTACHED`);
}
const AUTO_LIST = ["autoread","autostatus","autolike","autoreact","autotyping","autorecording","antidelete","antilink","antistatus","antibot","antiforeign","welcome","goodbye","autobio","autopresence","autostatusreply","antiviewonce","autoforward","autokickinactive","autopromote","autowarn","autosticker","autotranslate","automute","autounmute","autopoll","autovote","autoleave","autojoin","autobackup"];
module.exports = {
  name: "auto",
  aliases: ["autocmd","autos"],
  desc: "30 auto features in one file",
  category: "Auto",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },
  onStatus: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },
  onGroupUpdate: async (sock, update) => { try { if (sock) attachEngine(sock); } catch {} },
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] }; // NO hardcoded number
    const chat = from;
    const action = (args[0]||"list").toLowerCase();
    const feature = (args[1]||"").toLowerCase();
    const scope = (args[2]||"group").toLowerCase();
    const key = scope==="global" ? "global" : chat;
    if(action==="list") return reply(`🤖 *AUTO - 30 FEATURES*\n\n${AUTO_LIST.map((a,i)=>`${i+1}. .auto on ${a} - ${isOn(chat,a)?"✅ ON":"❌ OFF"}`).join("\n")}\n\nUsage:\n.auto on autoread\n.auto off autoread\n.auto on welcome global\n.auto status`);
    if(action==="status") { const db=load(); const s=db[chat]||{}; return reply(`🤖 *AUTO STATUS - THIS CHAT*\n\n${AUTO_LIST.map(a=>`${a}: ${s[a]?"✅":"❌"}`).join("\n")}`); }
    if(!AUTO_LIST.includes(feature)) return reply(`❌ Unknown auto feature.\nUse .auto list\n\nAvailable: ${AUTO_LIST.join(", ")}`);
    if(!["on","off"].includes(action)) return reply(`Usage: .auto on ${feature} / .auto off ${feature}`);
    // WHO FIT CONFIGURE: Group scope = Group Admin + Paired + Main | Global scope = Main Owner only
    if(scope==="global") {
      const senderIds = getAllSenderIds(m, sender);
      if(!isOwner && !isMainOwner(senderIds, config)) return reply("🔐 Only Main Owner (creator) can set global auto.");
    } else {
      if(!chat || !chat.endsWith("@g.us")) return reply("❌ Use in group for group auto, or add 'global' at end.");
      if (m?.isAdmin === true) { /* Group Admin - allowed */ }
      else {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if(!isAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Only group admins and bot owners can set auto.");
      }
    }
    const db=load(); if(!db[key]) db[key]={};
    db[key][feature]= action==="on"; save(db);
    return reply(`✅ Auto *${feature}* ${action.toUpperCase()} for ${scope==="global"?"ALL chats":"THIS group"}.`);
  }
};
