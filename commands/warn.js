"use strict";
// Commands/warn.js - FACELESS X MD
// .warn @user [reason] - Warn (3 warns = auto mute 1h)
// .warn unwarn @user - Remove 1 warn
// .warn warnlist - See all warns
// .warn reset @user - Reset 1 user (same as .resetwarn)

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
  const ctx = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || {};
  if(ctx.mentionedJid?.length) return digits(ctx.mentionedJid[0]);
  if(ctx.participant) return digits(ctx.participant);
  for(const a of args){ const d=digits(a); if(d.length>=7) return d; }
  return null;
}

module.exports = {
  name: "warn",
  aliases: ["warnings","warnlist"],
  desc: "Warn users - 3 warns = auto mute",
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

    // Admin check
    let metadata=null;
    try{ metadata=await sock.groupMetadata(chat); }catch{ return reply("❌ Could not load group info."); }
    const senderIds=new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
    const mainOwners=[...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
    const isBotOwner = m?.key?.fromMe || isOwner || [...senderIds].some(d=>mainOwners.includes(d));
    const senderP=metadata.participants.find(p=>getParticipantIds(p).some(id=>senderIds.has(id)));
    const isAdmin = m?.isAdmin===true || (senderP && (senderP.admin==="admin"||senderP.admin==="superadmin"));
    if(!isAdmin && !isBotOwner) return reply("⛔ Only group admins can warn users.");

    const botId=digits(sock.user?.id);
    const db=loadWarn(botId, chat);
    const sub=String(args[0]||"").toLowerCase();

    // --- .warn warnlist ---
    if(sub==="warnlist" || sub==="list"){
      const entries=Object.entries(db).filter(([_,v])=> (v?.count||0) > 0);
      if(!entries.length) return reply("✅ *WARN LIST*\n\nNo one has warns in this group.");
      let txt=`⚠️ *WARN LIST - ${entries.length} user(s)*\n\n`;
      for(const [num, v] of entries){
        txt+=`@${num} - ${v.count}/3 warns\n  Reason: ${v.reason||"No reason"}\n`;
      }
      const mentions=entries.map(([num])=> num+"@s.whatsapp.net");
      return await sock.sendMessage(from, { text:txt, mentions }, {quoted:m});
    }

    // --- .warn unwarn @user ---
    if(sub==="unwarn" || sub==="remove"){
      const target=getTarget(m, args.slice(1));
      if(!target) return reply("❌ Usage: .warn unwarn @user");
      if(!db[target] || !db[target].count) return reply(`✅ @${target} has no warns.`);
      db[target].count=Math.max(0, db[target].count-1);
      if(db[target].count===0) delete db[target];
      saveWarn(botId, chat, db);
      return await sock.sendMessage(from, { text:`✅ Removed 1 warn from @${target}\nWarns left: ${db[target]?.count||0}/3`, mentions:[target+"@s.whatsapp.net"] }, {quoted:m});
    }

    // --- .warn reset @user ---
    if(sub==="reset" || sub==="clear"){
      const target=getTarget(m, args.slice(1));
      if(!target) return reply("❌ Usage: .warn reset @user");
      delete db[target]; saveWarn(botId, chat, db);
      return await sock.sendMessage(from, { text:`🧹 Warns reset for @${target}\nWarns now: 0/3`, mentions:[target+"@s.whatsapp.net"] }, {quoted:m});
    }

    // --- .warn @user [reason] - Main warn ---
    const target=getTarget(m, args);
    if(!target) return reply("❌ Usage:\n.warm @user [reason]\n.warn unwarn @user\n.warn warnlist\n.warn reset @user\n\nExample: .warn @user spamming");
    // Don't warn admin / owner / bot
    const targetP=metadata.participants.find(p=>getParticipantIds(p).includes(target));
    if(!targetP) return reply("❌ User not in group.");
    if(targetP.admin==="admin" || targetP.admin==="superadmin") return reply("❌ Cannot warn an admin.");
    if(target===botId) return reply("❌ Cannot warn bot.");
    if(mainOwners.includes(target)) return reply("❌ Cannot warn owner.");

    const reason=args.filter(a=>!a.includes("@") && digits(a)!==target).join(" ") || "No reason";
    if(!db[target]) db[target]={ count:0, reason:"", history:[] };
    db[target].count+=1;
    db[target].reason=reason;
    db[target].history.push({ reason, by: digits(sender), at: Date.now() });
    saveWarn(botId, chat, db);

    const count=db[target].count;
    if(count >= 3){
      // Auto mute 1h - save to mute file if your mute system uses same format
      // Try to mute via mute system file
      try{
        const muteFile=path.join(DB_DIR, `mute_${botId}_${chat.replace(/[^0-9]/g,"")}.json`);
        let muteDb={}; try{ if(fs.existsSync(muteFile)) muteDb=JSON.parse(fs.readFileSync(muteFile,"utf8")); }catch{}
        muteDb[target]={ until: Date.now()+60*60*1000, reason:"3 warns" };
        fs.writeFileSync(muteFile, JSON.stringify(muteDb,null,2));
      }catch{}
      delete db[target]; saveWarn(botId, chat, db);
      return await sock.sendMessage(from, {
        text: `🚫 @${target} reached 3/3 warns!\nReason: ${reason}\n\n⏳ Auto-muted for 1 hour.\nWarns reset to 0.`,
        mentions:[target+"@s.whatsapp.net"]
      }, {quoted:m});
    }

    return await sock.sendMessage(from, {
      text: `⚠️ *WARN ${count}/3*\n\nUser: @${target}\nReason: ${reason}\nWarned by: @${digits(sender)}\n\n${count===2 ? "⚠️ One more warn = auto mute 1h!" : ""}`,
      mentions:[target+"@s.whatsapp.net", sender]
    }, {quoted:m});
  }
};
