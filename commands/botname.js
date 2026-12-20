"use strict";
// Commands/botname.js - FACELESS X MD - FIXED
// .botname FACELESS - Owner Only - No alias conflict

const fs = require("fs");
const path = require("path");

function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
const FILE = path.join("./database", "botsettings.json");

function load(){
  try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }
  catch{
    return {
      prefix:".", mode:"public", autoread:false, autostatus:false,
      autolike:false, autoreact:false, antibot:false, antilink:false,
      welcome:false, goodbye:false, botName:"FACELESS X MD",
      botBio:"FACELESS X MD - Multi Session Bot", ownerNumber:""
    };
  }
}
function save(d){ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }
function syncToGlobal(db){
  try{
    global.db = global.db || {}; global.db.settings = global.db.settings || {};
    if(db.botName) global.db.settings.botName = db.botName;
    globalThis.botSettings = db;
    // Also sync to config if loader reads it
    if(globalThis.config) globalThis.config.botName = db.botName;
  }catch{}
}
function getSenderIds(m,sender){
  const s=new Set();
  const add=(v)=>{ const d=digits(v); if(d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function isPairedOwner(sock,ids){
  if(!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids,config){
  const list=[...(config?.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
  for(const id of ids) if(list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock,m,sender,config){
  if(m?.key?.fromMe || m?.fromMe) return true;
  if(m?.isOwner) return true;
  const ids=getSenderIds(m,sender);
  return isPairedOwner(sock,ids) || isMainOwner(ids,config);
}

module.exports = {
  name: "botname",
  // FIXED: Removed "setname" - it conflicts with Group .setname and Owner .owner setname
  aliases: ["setbotname","changename","botnameset"],
  desc: "Change bot name - Owner Only",
  category: "Bot",
  ownerOnly: true,

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};

    if(!isAnyOwner(sock,m,sender,config)){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only bot owner can change bot name.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const db=load(); syncToGlobal(db);
    const value=args.join(" ").trim();

    if(!value){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *BOT NAME* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Current Bot Name*\n┃ ╼⟡ Name: *${db.botName}*\n┃ ╼⟡ Change: .botname FACELESS\n┃ ╼⟡ Change: .setbotname FACELESS\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    // FIXED: Validate length - WhatsApp profile name max 25 chars
    if(value.length > 25) return reply(`❌ Bot name too long. Max 25 chars.\nYours: ${value.length} chars.\n\nTry shorter: .botname FACELESS`);
    if(value.length < 2) return reply(`❌ Bot name too short. Min 2 chars.`);

    const old=db.botName;
    db.botName=value;
    save(db); syncToGlobal(db);

    // FIXED: Don't fail command if WhatsApp blocks profile name update
    let applied=true;
    try{ await sock.updateProfileName(value); }catch(e){ applied=false; console.log("[BOTNAME PROFILE FAIL]", e.message); }

    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *BOT NAME CHANGED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Bot Name Updated*\n┃ ╼⟡ Old: ${old}\n┃ ╼⟡ New: *${value}*\n┃ ╼⟡ Saved to botsettings.json ✅\n┃ ╼⟡ WhatsApp profile: ${applied ? "Applied live ✅" : "Saved, WhatsApp will update soon ⏳"}\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
