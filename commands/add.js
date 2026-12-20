"use strict";
// FACELESS X MD - .add - FIXED
// .add @user = Add to inactive exempt list (won't be tagged as inactive)

const fs = require("fs");
const path = require("path");

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function getIdsFromParticipant(p){
  const s=new Set();
  for(const v of [p?.id, p?.lid, p?.phoneNumber, p?.jid, p?.pn]){ const d=digits(v); if(d) s.add(d); }
  return [...s];
}
function exemptFile(botId, groupId){ return path.join("./database", `inactivetag_exempt_${botId}_${groupId.replace(/[^0-9]/g,"")}.json`); }
function loadExempt(botId, groupId){
  try{ const f=exemptFile(botId, groupId); if(!fs.existsSync(f)) return []; return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return []; }
}
function saveExempt(botId, groupId, list){
  try{ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(exemptFile(botId, groupId), JSON.stringify([...new Set(list.map(digits).filter(Boolean))],null,2)); }catch{}
}

module.exports = {
  name: "add",
  aliases: ["addexempt","addex"],
  desc: "Add user to inactive exempt list",
  category: "Group",
  ownerOnly: false,

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply,number;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply,number}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; number=ctx.number; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};

    const chat=from;
    if(!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // --- FIXED ADMIN CHECK: Use Baileys metadata once, check JID + LID + phone ---
    let metadata=null;
    try{ metadata=await sock.groupMetadata(chat); }catch{ return reply("❌ Could not load group info. Try again."); }

    const senderDigits = new Set([digits(sender), digits(m?.key?.participant), digits(m?.key?.remoteJidAlt)].filter(Boolean));
    // Also add sender from m.sender if present
    if(m?.sender) senderDigits.add(digits(m.sender));

    const botId = digits(number || sock.user?.id);
    const mainOwners = [...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);

    const isBotOwner = [...senderDigits].some(d => mainOwners.includes(d) || d===botId) || m?.key?.fromMe || isOwner;
    let isAdmin=false;
    const senderParticipant = metadata.participants.find(p=>{
      const ids=getIdsFromParticipant(p);
      return [...senderDigits].some(d=>ids.includes(d));
    });
    if(senderParticipant && (senderParticipant.admin==="admin" || senderParticipant.admin==="superadmin")) isAdmin=true;
    // Fallback: if loader already said isAdmin
    if(m?.isAdmin===true) isAdmin=true;

    if(!isAdmin && !isBotOwner){
      return reply("⛔ Only group admins and bot owners can use this.\n\nUsage: .add @user");
    }

    // --- FIXED TARGET: mentioned + reply + number in args ---
    const ctxInfo = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || m?.message?.videoMessage?.contextInfo || {};
    let rawTargets=[];
    for(const j of (ctxInfo.mentionedJid||[])) rawTargets.push(digits(j));
    if(ctxInfo.participant) rawTargets.push(digits(ctxInfo.participant));
    if(ctxInfo.participantAlt) rawTargets.push(digits(ctxInfo.participantAlt));
    // Also quoted message participant from Baileys v7
    if(ctxInfo.quotedMessage && ctxInfo.participant) rawTargets.push(digits(ctxInfo.participant));
    for(const a of args){ const d=digits(a); if(d.length>=7) rawTargets.push(d); }
    rawTargets=[...new Set(rawTargets.filter(Boolean))];

    if(!rawTargets.length) return reply("❌ Usage: `.add @user`\nReply to user or tag them.\nExample: .add @234807156915");

    let exempt=loadExempt(botId, chat);
    let added=0; let skipped=[];
    for(const t of rawTargets){
      const inGroup = metadata.participants.find(p=>getIdsFromParticipant(p).includes(t));
      if(!inGroup){ skipped.push(`${t} - not in group`); continue; }
      const allIds=getIdsFromParticipant(inGroup);
      const canonical=digits(inGroup.id)||t;
      const already=allIds.some(id=>exempt.includes(id));
      if(already){ skipped.push(`@${canonical} - already exempt`); continue; }
      for(const id of allIds) if(id) exempt.push(id);
      added++;
    }
    saveExempt(botId, chat, exempt);

    let msg=`✅ Added ➕ ${added} user(s) to exempt list.\nThey will NOT be tagged as inactive.\n\nTotal exempt: ${new Set(exempt).size}`;
    if(skipped.length) msg+=`\n⚠️ Skipped:\n${skipped.join("\n")}`;
    return reply(msg);
  }
};
