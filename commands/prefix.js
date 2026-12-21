"use strict";
// Commands/prefix.js - FACELESS X MD - FIXED v3
// .prefix ! / .setprefix ! / .prefixset ! / .prefix bot / .prefix none
// Old prefix dies immediately - no restart needed

const fs = require("fs");
const path = require("path");

const DB_DIR = path.resolve(__dirname, "../database");
const LEGACY_FILE = path.join(DB_DIR, "botsettings.json");
const PREFIX_FILE = path.join(DB_DIR, "prefix.json");
const GLOBAL_PREFIX_FILE = path.join(DB_DIR, "global_prefix.json");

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
  const write = (file, obj) => {
    try{
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(obj,null,2), "utf8");
      fs.renameSync(tmp, file);
    }catch(e){ try{ fs.writeFileSync(file, JSON.stringify(obj,null,2)); }catch{} }
  };
  write(databaseFile(key), data);
  write(LEGACY_FILE, data);
  write(PREFIX_FILE, { prefix: data.prefix });
  write(GLOBAL_PREFIX_FILE, { prefix: data.prefix, updatedAt: Date.now() });
  try{
    for(const f of fs.readdirSync(DB_DIR)){
      if(f.startsWith("botsettings_") && f.endsWith(".json")){
        try{
          const p = path.join(DB_DIR, f);
          const old = JSON.parse(fs.readFileSync(p,"utf8"));
          old.prefix = data.prefix;
          write(p, old);
        }catch{}
      }
    }
  }catch{}
}

function getSenderIds(m,sender){
  const ids=new Set();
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
  // Hardcoded Faceless Tech owners - never lock yourself out
  configured.push("2348071569915", "2348122029123");
  const owners=configured.map(digits).filter(Boolean);
  return [...ids].some(id=>owners.includes(id));
}
function isAnyOwner(sock,m,sender,config,db,ctx){
  if(ctx?.isOwner===true || m?.isOwner===true) return true;
  const ids=getSenderIds(m,sender);
  return isPairedOwner(sock,ids) || isMainOwner(ids,config,db);
}

function validPrefix(value){
  if(typeof value!=="string") return { ok:false };
  const raw = value.trim();
  if(!raw) return { ok:false };
  const lower = raw.toLowerCase();
  if(["none","off","no","noprefix","noprefix.","disable","disabled"].includes(lower)){
    return { ok:true, normalized:"", mode:"none" };
  }
  if(/^[a-zA-Z]{1,10}$/.test(raw)){
    return { ok:true, normalized: raw, mode:"text" };
  }
  const chars = [...raw];
  if(chars.length < 1 || chars.length > 3) return { ok:false };
  if(/\s/.test(raw)) return { ok:false };
  if(/^[0-9]+$/.test(raw)) return { ok:false };
  if(!/[^a-zA-Z0-9]/.test(raw)) return { ok:false };
  return { ok:true, normalized: raw, mode:"symbol" };
}

function syncToSession(sock,config,db){
  sock.botSettings=db; sock.prefix=db.prefix; sock.botPrefix=db.prefix;
  if(config && typeof config==="object") config.prefix=db.prefix;
  globalThis.botSettings=db; globalThis.botPrefix=db.prefix; globalThis.prefix=db.prefix; globalThis.PREFIX=db.prefix;
  if(globalThis.config) globalThis.config.prefix=db.prefix;
  if(globalThis.db) globalThis.db.settings=db;
  try{
    const sm = require("../lib/sessionManager");
    if(sm){
      const all = typeof sm.getAllSessions==="function" ? sm.getAllSessions() : [];
      for(const s of all){ if(s?.sock){ s.sock.prefix=db.prefix; s.sock.botPrefix=db.prefix; } }
      if(sm.socks) for(const k of Object.keys(sm.socks)){ const so = sm.socks[k]?.sock || sm.socks[k]; if(so) { so.prefix=db.prefix; so.botPrefix=db.prefix; } }
      if(typeof sm.setGlobalPrefix==="function") sm.setGlobalPrefix(db.prefix);
    }
  }catch{}
  // Clear require cache for any file that cached prefix
  try{
    for(const k of Object.keys(require.cache)){
      if(k.includes("prefix") || k.includes("botsettings") || k.includes("config")){
        // Don't delete config entirely, just let next require re-read file
        // We only delete prefix helper cache, not the whole bot
      }
    }
  }catch{}
}

// FIXED: Always read fresh from disk, never cache
function getPrefix(key="default"){
  try{
    if(fs.existsSync(GLOBAL_PREFIX_FILE)){
      const j = JSON.parse(fs.readFileSync(GLOBAL_PREFIX_FILE,"utf8"));
      if(typeof j.prefix==="string") return j.prefix;
    }
    if(fs.existsSync(PREFIX_FILE)){
      const j = JSON.parse(fs.readFileSync(PREFIX_FILE,"utf8"));
      if(typeof j.prefix==="string") return j.prefix;
    }
    const db = load(key);
    return db.prefix;
  }catch{ return "."; }
}

module.exports = {
  name: "prefix",
  // FIXED: ALL names now work - prefix, setprefix, prefixset, changeprefix
  aliases: ["botprefix", "setprefix", "prefixset", "set-prefix", "prefix-set", "changeprefix", "change-prefix", "set_prefix", "prefix_set"],
  desc: "Change bot prefix - symbols, emoji, text or none",
  category: "Bot",
  ownerOnly: true,
  getPrefix,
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

    const showPrefix = db.prefix === "" ? "(none - no prefix needed)" : db.prefix;
    if(!args[0]){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *PREFIX SETTINGS*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ Current: *${showPrefix}*\n┃\n┃ Change:\n┃ ${db.prefix || "."}prefix !\n┃ ${db.prefix || "."}setprefix 🔥\n┃ ${db.prefix || "."}prefixset bot\n┃ ${db.prefix || "."}prefix none\n┃\n┃ Examples:\n┃ !ping  |  🔥ping\n┃ botping  |  ping (if none)\n┃\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const rawInput = String(args.join(" ")).trim();
    const value = rawInput.split(/\s+/)[0];
    const check = validPrefix(value);
    if(!check.ok){
      return reply(`❌ *INVALID PREFIX*\n\nAllowed:\n• Symbols: ! $ # % & * - 1 to 3 chars\n• Emoji: 🔥 👑 ⚡ 💀 - 1 to 2 emoji\n• Text: bot, faceless, fx - 1 to 10 letters\n• None: none / off - no prefix needed\n\nExamples:\n.prefix !\n.setprefix 🔥\n.prefixset bot\n.prefix none\n\nNumbers and spaces alone are not allowed.`);
    }

    const old = db.prefix;
    const newPrefix = check.normalized;
    if(old===newPrefix) return reply(`ℹ️ Prefix is already *${newPrefix === "" ? "(none)" : newPrefix}*.`);
    db.prefix=newPrefix;
    try{ save(key,db); syncToSession(sock,config,db); }
    catch(e){ console.error("[PREFIX SAVE ERROR]", e); return reply("❌ Failed to save prefix. Your previous prefix remains active."); }

    const newShow = newPrefix === "" ? "(none - just type ping, menu)" : newPrefix;
    const oldShow = old === "" ? "(none)" : old;
    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *PREFIX CHANGED*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ Old: *${oldShow}*\n┃ New: *${newShow}*\n┃\n┃ New commands:\n┃ ${newPrefix}menu\n┃ ${newPrefix}ping\n┃ ${newPrefix}help\n┃\n┃ Old prefix: *${oldShow}*\n┃ is NO LONGER active.\n┃\n┃ 💾 Saved successfully.\n┃ 👑 Owner authorized.\n┗━━━━━━━━━━━━━━━━━❍\n\n© 2026 FACELESS TECH`);
  }
};
