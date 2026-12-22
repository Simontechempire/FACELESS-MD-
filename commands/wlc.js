"use strict";
// Commands/welcome.js - FACELESS X MD - FIXED v2
// FIX: Welcome was OFF by default + Render wipes database/welcome.json on redeploy = never sends
// FIX: Now ON by default for ALL groups. Only OFF if you do .welcome off
// FIX: Auto-patch Baileys like event.js - no onMessage needed

const axios = require("axios");
const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database", "welcome.json");
const WELCOME_VIDEO = "https://files.catbox.moe/689iu4.mp4";
const attachedSockets = new WeakSet();

function loadDB(){ try{ if(fs.existsSync(DB)) return JSON.parse(fs.readFileSync(DB,"utf8")); }catch(e){ console.log("[WLC DB]", e.message); } return {}; }
function saveDB(db){ try{ fs.mkdirSync(path.dirname(DB),{recursive:true}); fs.writeFileSync(DB, JSON.stringify(db,null,2)); }catch{} }
// ===== FIXED: ON by default - only false means OFF =====
function isOn(chat){
  const db = loadDB();
  if (db[chat] === false) return false; // explicitly OFF
  return true; // default ON - even if no file, even after Render redeploy
}
function norm(v){
  if(!v) return "";
  let s = String(v).trim();
  if(s.includes(":")) s = s.split(":")[0];
  s = s.replace(/@.*$/, "");
  return s.replace(/\D/g, "").toLowerCase();
}
function digits(v){ return norm(v); }
function getParticipant(participants, jid){
  const target = norm(jid);
  return (participants||[]).find(p => {
    const ids = [p.id, p.lid, p.phoneNumber, p.jid, p.pn].filter(Boolean);
    return ids.some(id => norm(id) === target);
  });
}

async function sendWelcome(sock, chat, jid){
  try{
    const metadata = await sock.groupMetadata(chat);
    const participant = getParticipant(metadata.participants||[], jid);
    const userJid = participant?.id || jid;
    const user = norm(userJid);
    if(!user){ console.log("[WLC] Could not identify joining member."); return; }
    const groupName = metadata.subject || "Group";
    const members = metadata.participants.length;
    const caption =
`╭───〔 🎉 *W E L C O M E* 〕───╮
│
│ 👋 *@${user} joined...*
│
│ ✦ ──── ✦ ──── ✦
│
│ 🏠 *${groupName}*
│ 👥 *Members now:* ${members}
│ 🎉 *Welcome to the family...*
│
│ ✦ ──── ✦ ──── ✦
│
│ 📖 *Read group rules & enjoy!*
│ ✨ *Make yourself at home.*
│
╰───〔 🎉 *WELCOME TO THE GROUP* 〕───╯`;
    try{
      const res = await axios.get(WELCOME_VIDEO, { responseType:"arraybuffer", timeout:20000, headers:{"User-Agent":"Mozilla/5.0"} });
      const buf = Buffer.from(res.data);
      if(!buf.length) throw new Error("Empty video");
      await sock.sendMessage(chat, { video:buf, caption, mentions:[userJid], mimetype:"video/mp4" });
    }catch(e){
      console.log("[WLC VIDEO] Video unavailable, sending text.");
      await sock.sendMessage(chat, { text:caption, mentions:[userJid] });
    }
    console.log(`[WLC SENT] @${user} in ${groupName}`);
  }catch(e){ console.log("[WLC ERROR]", e.message); }
}

async function onGroupUpdate(sock, update){
  try{
    if(!update || !update.id || !Array.isArray(update.participants)) return;
    const chat=update.id;
    const action=String(update.action||"").toLowerCase();
    if(!chat.endsWith("@g.us")) return;
    if(action!=="add" && action!=="join") return;
    if(!isOn(chat)){ console.log(`[WLC SKIP] Welcome OFF in ${chat}`); return; }
    for(const jid of update.participants){
      if(!jid) continue;
      const botIds=[sock.user?.id, sock.user?.lid].filter(Boolean);
      if(botIds.some(id=>norm(id)===norm(jid))) continue;
      await new Promise(r=>setTimeout(r,800));
      if(!isOn(chat)) break;
      await sendWelcome(sock, chat, jid);
    }
  }catch(e){ console.log("[WLC EVENT ERROR]", e.message); }
}

function attach(sock){
  if(!sock?.ev || attachedSockets.has(sock)) return;
  attachedSockets.add(sock);
  sock.ev.on("group-participants.update", update=>onGroupUpdate(sock, update));
  console.log("[WELCOME] Automatic listener attached ✅");
}

// ===== AUTO-PATCH - No onMessage / index.js needed =====
let patched = false;
function autoPatch(){
  if(patched) return;
  patched = true;
  try{
    const Baileys = require("@whiskeysockets/baileys");
    const orig = Baileys.default;
    if(!orig) return;
    function wrapped(...args){
      const sock = orig(...args);
      return attach(sock) || sock;
    }
    // attach returns undefined, so fix: attach then return sock
    function wrapped2(...args){
      const sock = orig(...args);
      attach(sock);
      return sock;
    }
    try{
      Object.defineProperty(Baileys, "default", { value: wrapped2, writable: true, configurable: true });
      console.log("[WELCOME] Auto-patched Baileys ✅ - Welcome ON by default");
    }catch{
      Baileys.makeWASocket = wrapped2;
    }
    try{
      if(Baileys.makeWASocket && Baileys.makeWASocket !== wrapped2){
        const orig2 = Baileys.makeWASocket;
        Baileys.makeWASocket = function(...a){ const s = orig2(...a); attach(s); return s; };
      }
    }catch{}
  }catch(e){ console.log("[WELCOME] Auto-patch failed:", e.message); }
}
autoPatch();

module.exports = {
  name: "welcome",
  aliases: ["wlc","wel"],
  desc: "Automatic group welcome - ON by default",
  category: "Group",
  ownerOnly: false,
  attach,
  attachEngine: attach,
  onMessage: async (ctx) => {
    try{ const sock = ctx?.sock; if(sock) attach(sock); }catch{}
    return false;
  },
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply,isOwner;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply,isOwner}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from||m?.key?.remoteJid; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; isOwner=ctx.isOwner||m?.isOwner; }
    if(!sock||!from) return;
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});
    attach(sock);

    if(!from?.endsWith("@g.us")) return reply("❌ This command only works in groups.");
    let metadata;
    try{ metadata=await sock.groupMetadata(from); }catch{ return reply("❌ Cannot retrieve group information."); }

    const senderIds=[sender, m?.sender, m?.key?.participant, m?.key?.participantAlt].filter(Boolean);
    const admin = metadata.participants.some(p=>{
      if(p.admin!=="admin" && p.admin!=="superadmin" && p.isAdmin!==true && p.isSuperAdmin!==true) return false;
      return senderIds.some(id=> norm(id)===norm(p.id) || norm(id)===norm(p.lid) || norm(id)===norm(p.phoneNumber));
    });
    const botOwner = Boolean(isOwner || m?.isOwner || m?.key?.fromMe);
    if(!admin && !botOwner) return reply("⛔ Only group admins can change welcome settings.");

    const sub=String(args[0]||"status").toLowerCase();
    const db=loadDB();
    if(sub==="on"){
      db[from]=true; saveDB(db); attach(sock);
      return reply("✅ *WELCOME ACTIVATED*\n\nNew member joins → automatic welcome video + message.");
    }
    if(sub==="off"){
      db[from]=false; saveDB(db);
      return reply("❌ *WELCOME DEACTIVATED*\n\nAutomatic welcome messages are now OFF.\nTo turn on again: .welcome on");
    }
    if(sub==="test"){
      await sendWelcome(sock, from, sender);
      return reply("✅ Welcome test sent - check above.");
    }
    return reply(`🎉 *WELCOME SETTINGS*\n\nStatus: ${isOn(from)?"ON ✅ (default)":"OFF ❌"}\n\n.welcome on\n.welcome off\n.welcome test`);
  }
};
