"use strict";
// Commands/prefix.js - FACELESS X MD - FIXED v2
// .prefix ! / .prefix 🔥 / .prefix bot / .prefix none
// Owner Only - Multi-session safe - Old prefix dies immediately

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

// FIXED: Save to EVERYWHERE sessionManager / menu / owner might read from
function save(key, data){
  fs.mkdirSync(DB_DIR,{recursive:true});
  const write = (file, obj) => {
    try{
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(obj,null,2), "utf8");
      fs.renameSync(tmp, file);
    }catch(e){ try{ fs.writeFileSync(file, JSON.stringify(obj,null,2)); }catch{} }
  };
  // 1. Per-session file
  write(databaseFile(key), data);
  // 2. Legacy file (some commands read this only)
  write(LEGACY_FILE, data);
  // 3. prefix.json (owner.js / menu.js read this)
  write(PREFIX_FILE, { prefix: data.prefix });
  // 4. Global prefix file - sessionManager can read this per-message
  write(GLOBAL_PREFIX_FILE, { prefix: data.prefix, updatedAt: Date.now() });
  // 5. Also save same prefix to ALL other session files, so old prefix dies for ALL bots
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
  const owners=configured.map(digits).filter(Boolean);
  return [...ids].some(id=>owners.includes(id));
}
function isAnyOwner(sock,m,sender,config,db,ctx){
  if(ctx?.isOwner===true || m?.isOwner===true) return true;
  const ids=getSenderIds(m,sender);
  return isPairedOwner(sock,ids) || isMainOwner(ids,config,db);
}

// ===== FIXED VALIDATION =====
// Allowed:
//  - Symbols: ! $ # % & * + - / ? . , : ; @ ~ ^ etc - 1 to 3 chars
//  - Emoji: 🔥 👑 ⚡ 💀 🦅 ❤️ etc - 1 to 2 emoji
//  - Text / Unique code: bot, faceless, x, fx, hello - 1 to 10 letters (no spaces inside, but "bot " allowed as typed)
//  - none / off / no / noprefix -> no prefix needed, commands work without prefix
function validPrefix(value){
  if(typeof value!=="string") return { ok:false };
  const raw = value.trim();
  if(!raw) return { ok:false };
  const lower = raw.toLowerCase();
  if(["none","off","no","noprefix","noprefix.","disable","disabled"].includes(lower)){
    return { ok:true, normalized:"", mode:"none" };
  }
  // Text prefix - e.g. "bot", "faceless", "fx"
  if(/^[a-zA-Z]{1,10}$/.test(raw)){
    return { ok:true, normalized: raw, mode:"text" };
  }
  // Symbol / Emoji prefix - count graphemes, not bytes
  const chars = [...raw]; // spreads emoji correctly
  if(chars.length < 1 || chars.length > 3) return { ok:false };
  if(/\s/.test(raw)) return { ok:false };
  // Must NOT be only numbers
  if(/^[0-9]+$/.test(raw)) return { ok:false };
  // Must contain at least 1 non-letter-or-digit OR emoji
  // Emoji test: if it has any char outside a-zA-Z0-9, accept it
  if(!/[^a-zA-Z0-9]/.test(raw)) return { ok:false };
  return { ok:true, normalized: raw, mode:"symbol" };
}

function syncToSession(sock,config,db){
  sock.botSettings=db; sock.prefix=db.prefix; sock.botPrefix=db.prefix;
  if(config && typeof config==="object") config.prefix=db.prefix;
  globalThis.botSettings=db; globalThis.botPrefix=db.prefix; globalThis.prefix=db.prefix; globalThis.PREFIX=db.prefix;
  if(globalThis.config) globalThis.config.prefix=db.prefix;
  if(globalThis.db) globalThis.db.settings=db;
  // If sessionManager exposes live sessions, update them too so old prefix dies NOW, no restart needed
  try{
    const sm = require("../lib/sessionManager");
    if(sm){
      const all = typeof sm.getAllSessions==="function" ? sm.getAllSessions() : [];
      for(const s of all){ if(s?.sock){ s.sock.prefix=db.prefix; s.sock.botPrefix=db.prefix; } }
      if(sm.socks) for(const k of Object.keys(sm.socks)){ const so = sm.socks[k]?.sock || sm.socks[k]; if(so) { so.prefix=db.prefix; so.botPrefix=db.prefix; } }
      if(typeof sm.setGlobalPrefix==="function") sm.setGlobalPrefix(db.prefix);
    }
  }catch{}
}

// Helper for sessionManager to read fresh prefix per message (no cache)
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
  aliases: ["botprefix","setprefix"],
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

    // Show current - handle "none" mode
    const showPrefix = db.prefix === "" ? "(none - no prefix needed)" : db.prefix;
    if(!args[0]){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔥 *PREFIX SETTINGS*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ Current: *${showPrefix}*\n┃\n┃ Change:\n┃ ${db.prefix || "."}prefix !\n┃ ${db.prefix || "."}prefix 🔥\n┃ ${db.prefix || "."}prefix bot\n┃ ${db.prefix || "."}prefix none\n┃\n┃ Examples:\n┃ !ping  |  🔥ping\n┃ botping  |  ping (if none)\n┃\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const rawInput = String(args.join(" ")).trim(); // allow "bot " style
    const value = rawInput.split(/\s+/)[0]; // take first word
    const check = validPrefix(value);
    if(!check.ok){
      return reply(`❌ *INVALID PREFIX*\n\nAllowed:\n• Symbols: ! $ # % & * - 1 to 3 chars\n• Emoji: 🔥 👑 ⚡ 💀 - 1 to 2 emoji\n• Text: bot, faceless, fx - 1 to 10 letters\n• None: none / off - no prefix needed\n\nExamples:\n.prefix !\n.prefix 🔥\n.prefix bot\n.prefix none\n\nNumbers and spaces alone are not allowed.`);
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
