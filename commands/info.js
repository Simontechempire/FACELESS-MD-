"use strict";
// Commands/owner/info.js - FIXED REPLY - Reply = That Person Details
// Reply to someone + .info -> Show THAT person, not Unknown, not bot

const fs = require("fs");
const path = require("path");
const DB = path.join(process.cwd(), "database");
const BAN_FILE = path.join(DB, "banned.json");
const START_TIME = globalThis.__BOT_START__ || (globalThis.__BOT_START__ = Date.now());

function digits(v){ return String(v||"").split(":")[0].replace(/@.*$/,"").replace(/\D/g,""); }
function normalizeJid(jid=""){ return String(jid).split(":")[0]; }
function readJSON(f,fb){ try{ return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return fb; } }
function formatUptime(ms){ const s=Math.floor(ms/1000); return `${Math.floor(s/86400)}d ${Math.floor((s%86400)/3600)}h ${Math.floor((s%3600)/60)}m ${s%60}s`; }

// Get contextInfo from ANY message type
function getContext(m){
  const msg=m?.message||{};
  for(const t of ["extendedTextMessage","imageMessage","videoMessage","documentMessage","stickerMessage","audioMessage"]){
    if(msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

module.exports={
  name:"info",
  aliases:["about"],
  desc:"Reply to someone = That person details",
  category:"Owner",
  ownerOnly:false,
  execute: async (a,b,c)=>{
    let sock,m,args,from,reply;
    if(a?.sock) ({sock,m,args=[],from,reply}=a);
    else{ sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});

    const ctx=getContext(m);
    const isGroup=from?.endsWith("@g.us");

    // ===== FIXED: GET TARGET FROM EVERYWHERE - REPLY FIRST =====
    let targetJid=null;
    let quotedName=null; // Name from replied message - THIS FIXES Unknown

    // 1. Framework quoted object - m.quoted (many bots use this)
    if(m?.quoted){
      if(m.quoted.sender) targetJid=normalizeJid(m.quoted.sender);
      if(m.quoted.participant) targetJid=normalizeJid(m.quoted.participant);
      if(m.quoted.pushName) quotedName=m.quoted.pushName;
      if(m.quoted.name) quotedName=m.quoted.name;
      if(m.quoted.notify) quotedName=m.quoted.notify;
    }
    // 2. Baileys contextInfo - reply
    if(!targetJid && ctx.participant) targetJid=normalizeJid(ctx.participant);
    if(!targetJid && ctx.participantAlt) targetJid=normalizeJid(ctx.participantAlt);
    // 3. Quoted pushName from contextInfo - some Baileys versions store it in quotedMessage
    if(!quotedName && ctx.quotedMessage){
      // quotedMessage itself has no name, but try m.message.extendedTextMessage.contextInfo
    }
    // 4. Mentioned
    if(!targetJid && ctx.mentionedJid?.length) targetJid=normalizeJid(ctx.mentionedJid[0]);
    if(!targetJid && m?.mentionedJid?.length) targetJid=normalizeJid(m.mentionedJid[0]);
    // 5. Typed number
    if(!targetJid && args[0]){
      const n=digits(String(args[0]).replace("@",""));
      if(n.length>=7) targetJid=`${n}@s.whatsapp.net`;
    }

    // ===== IF REPLY / TARGET: SHOW THAT PERSON =====
    if(targetJid){
      let num=digits(targetJid);
      let name=quotedName||"Unknown"; // USE QUOTED NAME FIRST
      let isAdmin="No", isSuperAdmin="No", groupRole="Member", groupName="";
      let ppUrl=null, isOnWhatsApp="Unknown", isBanned="NO ✅";
      let participantData=null, realPhone=null;

      // Banned check
      try{
        const bans=readJSON(BAN_FILE,[]);
        if(bans.some(b=>digits(b)===num||normalizeJid(b)===normalizeJid(targetJid))) isBanned="YES 🚫";
      }catch{}

      // Group metadata - FIXED: Resolve LID -> Real Phone Number
      if(isGroup){
        try{
          const meta=await sock.groupMetadata(from);
          groupName=meta.subject||"";
          participantData=meta.participants.find(x=>{
            const ids=[x.id,x.lid,x.phoneNumber].filter(Boolean).map(v=>normalizeJid(v));
            return ids.includes(normalizeJid(targetJid)) || ids.some(id=>digits(id)===num);
          });
          if(participantData){
            // FIXED: Real phone from phoneNumber field (LID -> PN)
            if(participantData.phoneNumber) realPhone=digits(participantData.phoneNumber);
            if(realPhone && realPhone.length>=7) num=realPhone; // Use real phone, not LID
            // Name: quotedName > notify > name > verifiedName
            if(name==="Unknown") name=participantData.notify||participantData.name||participantData.verifiedName||"Unknown";
            if(participantData.admin==="admin"){ isAdmin="YES ✅"; groupRole="Admin"; }
            if(participantData.admin==="superadmin"){ isSuperAdmin="YES ✅"; groupRole="Super Admin / Creator"; isAdmin="YES ✅"; }
          }
        }catch(e){ console.log("[INFO META]",e.message); }
      }

      // FIXED: If name still Unknown, try sock.getName with BOTH LID and PN
      if(name==="Unknown"){
        try{
          if(typeof sock.getName==="function"){
            let n=await sock.getName(targetJid);
            if(n && n!==targetJid && !n.includes("@")) name=n;
            if(name==="Unknown" && num){
              let n2=await sock.getName(`${num}@s.whatsapp.net`);
              if(n2 && n2!==`${num}@s.whatsapp.net` && !n2.includes("@")) name=n2;
            }
          }
        }catch{}
      }
      // Last fallback: if target is sender, use pushName
      if(name==="Unknown" && m.pushName && normalizeJid(m.key.participant||m.key.remoteJid)===normalizeJid(targetJid)) name=m.pushName;

      let isOwner=["2348071569915","2348122029123"].includes(num)?"YES 👑 FACELESS TECH":"NO";

      // PP - try LID, then PN
      try{ ppUrl=await sock.profilePictureUrl(targetJid,"image"); }catch{}
      if(!ppUrl && num) try{ ppUrl=await sock.profilePictureUrl(`${num}@s.whatsapp.net`,"image"); }catch{}
      if(!ppUrl && participantData?.lid) try{ ppUrl=await sock.profilePictureUrl(participantData.lid,"image"); }catch{}

      // WhatsApp check
      try{
        const res=await sock.onWhatsApp([`${num}@s.whatsapp.net`]);
        if(Array.isArray(res)&&res.length) isOnWhatsApp=res[0]?.exists?"YES ✅":"NO ❌";
      }catch{}

      // About
      let about="Not set / Private";
      try{
        const st=await sock.fetchStatus(`${num}@s.whatsapp.net`).catch(()=>null);
        if(st?.status) about=st.status;
        else{
          const st2=await sock.fetchStatus(targetJid).catch(()=>null);
          if(st2?.status) about=st2.status;
        }
      }catch{}

      const text=
        `╭━━〔 👤 PERSON INFO 〕━━╮\n`+
        `┃\n`+
        `┃ 👤 Name: ${name}\n`+
        `┃ 📞 Number: +${num}\n`+
        `┃ 🆔 JID: ${targetJid}\n`+
        `┃ 💬 WhatsApp: wa.me/${num}\n`+
        `┃ 📝 About / Bio: ${about}\n`+
        `┃ 📱 On WhatsApp: ${isOnWhatsApp}\n`+
        `┃\n`+
        `┃ 👥 *GROUP DETAILS*\n`+
        `┃ Group: ${isGroup?`Yes - ${groupName}`:"No - DM"}\n`+
        `┃ Role: ${groupRole}\n`+
        `┃ Is Admin: ${isAdmin}\n`+
        `┃ Is SuperAdmin: ${isSuperAdmin}\n`+
        `┃\n`+
        `┃ 🛡️ *BOT DETAILS*\n`+
        `┃ Is Owner: ${isOwner}\n`+
        `┃ Is Banned: ${isBanned}\n`+
        `┃\n`+
        `╰━━━━━━━━━━━━━━━━━━━━╯`;

      if(ppUrl){
        try{
          const axios=require("axios");
          const r=await axios.get(ppUrl,{responseType:"arraybuffer",timeout:20000});
          return sock.sendMessage(from,{image:Buffer.from(r.data),caption:text,mentions:[targetJid]}, {quoted:m});
        }catch{}
      }
      return sock.sendMessage(from,{text,mentions:[targetJid]},{quoted:m});
    }

    // ===== NO TARGET: BOT INFO =====
    let groups=0,members=0;
    try{ const chats=await sock.groupFetchAllParticipating(); const list=Object.values(chats||{}); groups=list.length; members=list.reduce((t,g)=>t+(g.participants?.length||0),0); }catch{}
    const bans=readJSON(BAN_FILE,[]);
    return reply(
      `╭━━〔 🤖 FACELESS X MD 〕━━╮\n`+
      `┃\n`+
      `┃ 🤖 Bot Name: FACELESS X MD\n`+
      `┃ 🏢 Brand: FACELESS TECH\n`+
      `┃ 📱 Bot Number: ${sock.user?.id?.split(":")[0]||"Unknown"}\n`+
      `┃ ⏰ Uptime: ${formatUptime(Date.now()-START_TIME)}\n`+
      `┃ 🛠️ Mode: ${globalThis.botMode||"public"}\n`+
      `┃ 🔣 Prefix: ${globalThis.botPrefix||"."}\n`+
      `┃ 👥 Groups: ${groups}\n`+
      `┃ 👤 Group Members: ${members}\n`+
      `┃ 🚫 Banned: ${bans.length}\n`+
      `┃\n`+
      `┃ 👑 *OWNERS - FACELESS TECH*\n`+
      `┃ 📞 +234 807 156 9915\n`+
      `┃ 📞 +234 812 202 9123\n`+
      `┃ 💬 wa.me/2348071569915\n`+
      `┃ 💬 wa.me/2348122029123\n`+
      `┃\n`+
      `╰━━━━━━━━━━━━━━━━━━━━╯\n\n`+
      `💡 Reply to person message + .info`
    );
  }
};
