"use strict";
// Commands/resetwarn.js - FACELESS X MD
// .resetwarn @user - Reset 1 user warns
// .resetwarn all - Reset ALL warns in group

const fs = require("fs");
const path = require("path");
const DB_DIR = "./database";

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function warnFile(botId, chat){ return path.join(DB_DIR, `warn_${botId}_${chat.replace(/[^0-9]/g,"")}.json`); }
function loadWarn(botId, chat){
  try{ const f=warnFile(botId,chat); if(!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return {}; }
}
function saveWarn(botId, chat, data){ fs.mkdirSync(DB_DIR,{recursive:true}); fs.writeFileSync(warnFile(botId,chat), JSON.stringify(data,null,2)); }
function getParticipantIds(p){
  const s=new Set();
  for(const v of [p?.id, p?.lid, p?.phoneNumber, p?.jid, p?.pn]){ const d=digits(v); if(d) s.add(d); }
  return [...s];
}
function getTarget(m, args){
  const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
  if(ctx.mentionedJid?.length) return digits(ctx.mentionedJid[0]);
  if(ctx.participant) return digits(ctx.participant);
  for(const a of args){ const d=digits(a); if(d.length>=7) return d; }
  return null;
}

module.exports = {
  name: "resetwarn",
  aliases: ["clearwarn","resetwarns","clearwarns","unwarnall"],
  desc: "Reset warn(s) - 1 user or all",
  category: "Group",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(t)=>await sock.sendMessage(from,{text:t},{quoted:m});
    if(!config) config={mainOwner:[]};

    const chat=from;
    if(!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let metadata=null;
    try{ metadata=await sock.groupMetadata(chat); }catch{ return reply("❌ Could not load group info."); }
    const senderIds=new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
    const mainOwners=[...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
    const isBotOwner = m?.key?.fromMe || isOwner || [...senderIds].some(d=>mainOwners.includes(d));
    const senderP=metadata.participants.find(p=>getParticipantIds(p).some(id=>senderIds.has(id)));
    const isAdmin = m?.isAdmin===true || (senderP && (senderP.admin==="admin"||senderP.admin==="superadmin"));
    if(!isAdmin && !isBotOwner) return reply("⛔ Only group admins can reset warns.");

    const botId=digits(sock.user?.id);
    const sub=String(args[0]||"").toLowerCase();

    // .resetwarn all - Reset ALL
    if(sub==="all"){
      const db=loadWarn(botId, chat);
      const count=Object.keys(db).length;
      saveWarn(botId, chat, {});
      return reply(`🧹 *ALL WARNS RESET*\n\nCleared warns for ${count} user(s).\nEveryone now 0/3.`);
    }

    // .resetwarn @user
    const target=getTarget(m, args);
    if(!target) return reply("❌ Usage:\n.resetwarn @user - Reset 1 user\n.resetwarn all - Reset everyone\n\nExample: .resetwarn @user");
    const db=loadWarn(botId, chat);
    if(!db[target]) return reply(`✅ @${target} already has 0 warns.`);
    delete db[target]; saveWarn(botId, chat, db);
    return await sock.sendMessage(from, { text:`🧹 Warns reset for @${target}\nWarns now: 0/3 ✅`, mentions:[target+"@s.whatsapp.net"] }, {quoted:m});
  }
};
