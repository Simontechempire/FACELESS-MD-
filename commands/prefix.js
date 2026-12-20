"use strict";
// Commands/prefix.js - FACELESS X MD - FIXED
// .prefix ! - Owner Only - Multi-session safe

const fs = require("fs");
const path = require("path");

const DB_DIR = path.resolve(__dirname, "../database");
const LEGACY_FILE = path.join(DB_DIR, "botsettings.json");
const PREFIX_FILE = path.join(DB_DIR, "prefix.json"); // FIXED: owner.js reads this file

const DEFAULTS = {
  prefix: ".", mode: "public", autoread: false, autostatus: false,
  autolike: false, autoreact: false, antibot: false, antilink: false,
  welcome: false, goodbye: false, botName: "FACELESS X MD",
  botBio: "FACELESS X MD - Multi Session Bot", ownerNumber: "", fixit: false
};

function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
function sessionKey(sock, ctx){
  for(const cand of [ctx?.botId, ctx?.sessionId, ctx?.sessionKey, sock?.sessionId, sock?.user?.id, sock?.user?.lid]){
    const id=digits(cand); if(id) return id;
  }
  return "default";
}
function databaseFile(key){ return path.join(DB_DIR, `botsettings_${key}.json`); }
function load(key){
  fs.mkdirSync(DB_DIR,{recursive:true});
  const file=databaseFile(key);
  if(fs.existsSync(file)){
    try{ return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(file,"utf8")) }; }catch{ return {...DEFAULTS}; }
  }
  if(fs.existsSync(LEGACY_FILE)){
    try{ return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(LEGACY_FILE,"utf8")) }; }catch{}
  }
  return {...DEFAULTS};
}
function save(key, data){
  fs.mkdirSync(DB_DIR,{recursive:true});
  const file=databaseFile(key);
  const tmp=`${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data,null,2), "utf8");
  fs.renameSync(tmp, file);
  // FIXED: Also save to prefix.json so owner.js / menu.js see same prefix
  try{ fs.writeFileSync(PREFIX_FILE, JSON.stringify({ prefix: data.prefix },null,2)); }catch{}
}

function getSenderIds(m,sender){
  const ids=new Set();
  const add=(v)=>{ const d=digits(v); if(d) s_add(d); function s_add(x){ if(x) ids.add(x); } };
  // Simpler: direct
  for(const v of [sender, m?.sender, m?.key?.participant, m?.key?.participantAlt, m?.key?.remoteJidAlt]){
    const id=digits(v); if(id) ids.add(id);
  }
  const remote=m?.key?.remoteJid;
  if(remote && !remote.endsWith("@g.us") && !remote.endsWith("@broadcast")){ const id=digits(remote); if(id) ids.add(id); }
  return ids;
}
function isPairedOwner(sock,ids){
  if(!sock?.user) return false;
  const botIds=[digits(sock.user.id), digits(sock.user.lid)].filter(Boolean);
  return botIds.some(id=>ids.has(id));
}
function isMainOwner(ids,config,db){
  const configured=[];
  const collect=(v)=>{ if(Array.isArray(v)) configured.push(...v); else if(typeof v==="string" && v.trim()) configured.push(...v.split(",")); };
  collect(config?.mainOwner); collect(config?.ownerNumber); collect(config?.owner); collect(db?.ownerNumber);
  collect(process.env.MAIN_OWNER); collect(process.env.OWNER_NUMBER);
  const owners=configured.map(digits).filter(Boolean);
  return [...ids].some(id=>owners.includes(id));
}
function isAnyOwner(sock,m,sender,config,db,ctx){
  if(ctx?.isOwner===true || m?.isOwner===true) return true;
  const ids=getSenderIds(m,sender);
  return isPairedOwner(sock,ids) || isMainOwner(ids,config,db);
}
function validPrefix(value){
  if(typeof value!=="string") return false;
  const p=value.trim();
  if(!p) return false;
  if([...p].length>3) return false;
  if(/\s/.test(p)) return false;
  if(/[a-zA-Z0-9]/.test(p)) return false;
  return true;
}
function syncToSession(sock,config,db){
  sock.botSettings=db; sock.prefix=db.prefix; sock.botPrefix=db.prefix;
  if(config && typeof config==="object") config.prefix=db.prefix;
  globalThis.botSettings=db; globalThis.botPrefix=db.prefix; globalThis.prefix=db.prefix; globalThis.PREFIX=db.prefix;
  if(globalThis.config) globalThis.config.prefix=db.prefix;
  if(globalThis.db) globalThis.db.settings=db;
}

module.exports = {
  name: "prefix",
  // FIXED: Removed "setprefix" - that belongs to .owner setprefix. Use .prefix / .botprefix only
  aliases: ["botprefix"],
  desc: "Change bot prefix",
  category: "Bot",
  ownerOnly: true,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply,ctx;
    if(a?.sock){ ctx=a; ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.key?.remoteJid||m?.chat||m?.from; sender=ctx.sender; isOwner=ctx.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!sock||!m||!from) throw new Error("Invalid prefix command context.");
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});

    const key=sessionKey(sock,ctx);
    const db=load(key);
    if(!isAnyOwner(sock,m,sender,config,db,{...ctx,isOwner})){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *OWNER ONLY*\n┗━━━━━━━━━━━━━━━━━❍\n┃ Only the bot owner can\n┃ change the command prefix.\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    syncToSession(sock,config,db);
    if(!args[0]){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *PREFIX SETTINGS*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ Current: *${db.prefix}*\n┃\n┃ Change:\n┃ ${db.prefix}prefix !\n┃\n┃ Example:\n┃ ${db.prefix}ping\n┃\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    const value=String(args[0]).trim();
    if(!validPrefix(value)){
      return reply(`❌ *INVALID PREFIX*\n\nUse 1-3 special characters.\n\nExamples:\n.prefix !\n.prefix $\n.prefix #\n.prefix !!\n\nLetters, numbers and spaces\nare not allowed.`);
    }
    const old=db.prefix;
    if(old===value) return reply(`ℹ️ Prefix is already *${value}*.`);
    db.prefix=value;
    try{ save(key,db); syncToSession(sock,config,db); }
    catch(e){ console.error("[PREFIX SAVE ERROR]", e); return reply("❌ Failed to save prefix. Your previous prefix remains active."); }

    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *PREFIX CHANGED*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ Old: *${old}*\n┃ New: *${value}*\n┃\n┃ New commands:\n┃ ${value}menu\n┃ ${value}ping\n┃ ${value}help\n┃\n┃ Old prefix: *${old}*\n┃ is no longer active.\n┃\n┃ 💾 Saved successfully.\n┃ 👑 Owner authorized.\n┗━━━━━━━━━━━━━━━━━❍\n\n© 2026 FACELESS TECH`);
  }
};
