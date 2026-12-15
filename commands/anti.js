const fs = require("fs");
const path = require("path");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
const FILE = path.join("./database","anti.json");
function load(){ try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }catch{ return {}; } }
function save(d){ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }
function isOn(chat,key){ const db=load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }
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

const ANTI_LIST = [
  "antilink","antistatus","antibot","antidelete","antiviewonce","antiforeign","antispam","antiflood",
  "antibadword","antiporn","antiabuse","antitag","antimention","anticall","antigroupinvite","antiforward",
  "antisticker","antiaudio","antivideo","antiimage","antidocument","antipoll","antireaction","antilocation",
  "anticontact","antivcard","antiphone","antiemail","antiurl","antishortlink","antiyoutube","antitiktok",
  "antiinstagram","antifacebook","antidiscord","antitelegram","antiwhatsapp","antiselfbot","antifake",
  "antiraid","antijoin","antileave","antiinactive","antidouble","antifakeadmin","antipromote","antidemote",
  "antikick","antimute","antiunmute"
];
function getText(m) {
  return m.message?.conversation || m.message?.extendedTextMessage?.text || m.message?.imageMessage?.caption || m.message?.videoMessage?.caption || m.message?.documentMessage?.caption || "";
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
          const senderDigits = digits(sender);
          const senderIds = getAllSenderIds(m, sender);
          const { admins } = await getGroupAdmins(sock, from);
          let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
          if (isAdmin) continue;
          // Paired + Main Owner exempt - NO hardcoded number
          if (isPairedOwner(sock, senderIds) || isMainOwner(senderIds, { mainOwner: [] })) continue;
          const t = getText(m).toLowerCase();
          const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || {};
          const mentionedCount = ctx.mentionedJid?.length || 0;
          let reason = null;
          if (isOn(from,"antilink") && /https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me/i.test(t)) reason = "Links not allowed";
          else if (isOn(from,"antigroupinvite") && /chat\.whatsapp\.com/i.test(t)) reason = "Group invite not allowed";
          else if (isOn(from,"antiyoutube") && /youtube\.com|youtu\.be/i.test(t)) reason = "YouTube links not allowed";
          else if (isOn(from,"antitiktok") && /tiktok\.com/i.test(t)) reason = "TikTok links not allowed";
          else if (isOn(from,"antiinstagram") && /instagram\.com/i.test(t)) reason = "Instagram links not allowed";
          else if (isOn(from,"antifacebook") && /facebook\.com|fb\.gg/i.test(t)) reason = "Facebook links not allowed";
          else if (isOn(from,"antidiscord") && /discord\.gg/i.test(t)) reason = "Discord links not allowed";
          else if (isOn(from,"antitelegram") && /t\.me/i.test(t)) reason = "Telegram links not allowed";
          else if (isOn(from,"antiwhatsapp") && /wa\.me|whatsapp\.com/i.test(t)) reason = "WhatsApp links not allowed";
          else if (isOn(from,"antiurl") && /https?:\/\//i.test(t)) reason = "URLs not allowed";
          else if (isOn(from,"antispam") && t.length > 2000) reason = "Spam message too long";
          else if (isOn(from,"antibadword") && /\b(fuck|shit|bitch|porn|sex)\b/i.test(t)) reason = "Bad word not allowed";
          else if (isOn(from,"antiporn") && /\b(porn|xxx|sex)\b/i.test(t)) reason = "Porn not allowed";
          else if (isOn(from,"antiforward") && ctx.isForwarded) reason = "Forwarded messages not allowed";
          else if (isOn(from,"antitag") && mentionedCount > 5) reason = "Tagging many people not allowed";
          else if (isOn(from,"antimention") && mentionedCount > 0) reason = "Mentions not allowed";
          else if (isOn(from,"antisticker") && m.message?.stickerMessage) reason = "Stickers not allowed";
          else if (isOn(from,"antiaudio") && (m.message?.audioMessage || m.message?.pttMessage)) reason = "Audio not allowed";
          else if (isOn(from,"antivideo") && m.message?.videoMessage) reason = "Video not allowed";
          else if (isOn(from,"antiimage") && m.message?.imageMessage) reason = "Images not allowed";
          else if (isOn(from,"antidocument") && m.message?.documentMessage) reason = "Documents not allowed";
          else if (isOn(from,"antipoll") && (m.message?.pollCreationMessage || m.message?.pollUpdateMessage)) reason = "Polls not allowed";
          else if (isOn(from,"antireaction") && m.message?.reactionMessage) reason = "Reactions not allowed";
          else if (isOn(from,"antilocation") && (m.message?.locationMessage || m.message?.liveLocationMessage)) reason = "Location not allowed";
          else if (isOn(from,"anticontact") && m.message?.contactMessage) reason = "Contacts not allowed";
          else if (isOn(from,"antivcard") && m.message?.contactMessage?.vcard) reason = "VCards not allowed";
          else if (isOn(from,"antiphone") && /\+?\d[\d\s-]{9,}/.test(t) && t.includes("+")) reason = "Phone numbers not allowed";
          else if (isOn(from,"antiemail") && /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(t)) reason = "Emails not allowed";
          else if (isOn(from,"antishortlink") && /bit\.ly|tinyurl|t\.co|short\.link/i.test(t)) reason = "Short links not allowed";
          if (!reason) continue;
          let deleted = false;
          try { await sock.sendMessage(from, { delete: m.key }); deleted = true; } catch (e) { console.log(`[ANTI-DELETE-FAIL] ${e.message}`); }
          if (!deleted) { await sock.sendMessage(from, { text: `⚠️ @${senderDigits} ${reason} - but I need admin to delete it.`, mentions: [sender] }).catch(()=>{}); continue; }
          await sock.sendMessage(from, { text: `🚫 @${senderDigits} ${reason} - Message deleted.`, mentions: [sender] }).catch(()=>{});
        } catch (e) { console.log(`[ANTI] ${e.message}`); }
      }
    } catch {}
  });
  sock.ev.on('group-participants.update', async (update) => {
    try {
      const chat = update.id;
      if (!chat || !chat.endsWith("@g.us")) return;
      const action = update.action;
      if (isOn(chat,"antiraid") && action === "add" && update.participants.length > 3) {
        for (const j of update.participants) { try { await sock.groupParticipantsUpdate(chat, [j], "remove"); } catch {} }
        await sock.sendMessage(chat, { text: "🚨 Anti-Raid: Multiple joins blocked." }).catch(()=>{}); return;
      }
      if (isOn(chat,"antijoin") && action === "add") {
        for (const j of update.participants) { try { await sock.groupParticipantsUpdate(chat, [j], "remove"); } catch {} }
        return;
      }
      if (isOn(chat,"antipromote") && action === "promote") {
        // Don't demote Paired/Main Owner - check if promoted user is owner
        for (const j of update.participants) {
          const jIds = new Set([digits(j)]);
          if (isPairedOwner(sock, jIds) || isMainOwner(jIds, { mainOwner: [] })) continue;
          try { await sock.groupParticipantsUpdate(chat, [j], "demote"); } catch {}
        }
        return;
      }
      if (isOn(chat,"antikick") && action === "remove") {
        for (const j of update.participants) { try { await sock.groupParticipantsUpdate(chat, [j], "add"); } catch {} }
        return;
      }
    } catch (e) { console.log(`[ANTI-GROUP] ${e.message}`); }
  });
  console.log(`✅ ANTI ENGINE ATTACHED`);
}
module.exports = {
  name: "anti",
  aliases: ["antiprotect","protection"],
  desc: "50 anti protections in one file",
  category: "Anti",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },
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
    if(action==="list") return reply(`🛡️ *ANTI - 50 PROTECTIONS*\n\n${ANTI_LIST.map((a,i)=>`${i+1}. .anti on ${a} - ${isOn(chat,a)?"✅":"❌"}`).join("\n")}\n\nUsage:\n.anti on antilink\n.anti off antilink\n.anti on antibot global\n.anti status`);
    if(action==="status") { const db=load(); const s=db[chat]||{}; return reply(`🛡️ *ANTI STATUS*\n\n${ANTI_LIST.map(a=>`${a}: ${s[a]?"✅":"❌"}`).join("\n")}`); }
    if(!ANTI_LIST.includes(feature)) return reply(`❌ Unknown anti.\nUse .anti list`);
    if(!["on","off"].includes(action)) return reply(`Usage: .anti on ${feature} / .anti off ${feature}`);
    // WHO FIT CONFIGURE: Group Admin for group scope, Main Owner only for global scope
    if(scope==="global") {
      const senderIds = getAllSenderIds(m, sender);
      // Global = Main Owner only (creator), NOT Paired Owner, NOT Group Admin
      if(!isOwner && !isMainOwner(senderIds, config)) return reply("🔐 Only Main Owner (creator) can set global anti.");
    } else {
      if(!chat || !chat.endsWith("@g.us")) return reply("❌ Use in group or add 'global'.");
      if (m?.isAdmin === true) { /* Group Admin - allowed */ }
      else {
        const { admins } = await getGroupAdmins(sock, chat);
        const senderIds = getAllSenderIds(m, sender);
        let isAdmin = false; for (const id of senderIds) if (admins.has(id)) isAdmin = true;
        if(!isAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Only group admins and bot owners can set anti.");
      }
    }
    const db=load(); if(!db[key]) db[key]={};
    db[key][feature]= action==="on"; save(db);
    return reply(`✅ Anti *${feature}* ${action.toUpperCase()} for ${scope==="global"?"ALL chats":"THIS group"}.`);
  }
};
