"use strict";
// FACELESS X MD - CHATBOT V3 FIXED
// DM = OFF until .chatbot on | Group = OFF until .chatbot on + TAG ONLY
// Human-like style, Rules + Voice Note human voice
// GROQ_API_KEY from Render Env - no key in code

const axios = require("axios");
const fs = require("fs");
const path = require("path");

function getKey(){ return process.env.GROQ_API_KEY || ""; }
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }

const FILE = path.join("./database","chatbot.json");
const STYLE_FILE = path.join("./database","chatbot-style.json");
const MEMORY_FILE = path.join("./database","chatbot-memory.json");
const STICKER_DIR = path.join("./database","owner-stickers");
const VOICE_DIR = path.join("./database","owner-voice");
const MODELS = [process.env.GROQ_MODEL || "openai/gpt-oss-20b", "openai/gpt-oss-20b", "qwen/qwen3-32b"];

function loadJson(f,def){ try{ if(fs.existsSync(f)) return JSON.parse(fs.readFileSync(f,"utf8")); }catch{} return def; }
function saveJson(f,d){ fs.mkdirSync(path.dirname(f),{recursive:true}); fs.writeFileSync(f, JSON.stringify(d,null,2)); }
function load(){ return loadJson(FILE, {}); }
function save(d){ saveJson(FILE,d); }

// --- FIXED CONTROL: DM and Group BOTH OFF by default. Only .chatbot on turns ON ---
function getCfg(chat, db){
  if(typeof db[chat]==="object") return { on:false, voice:false, mimic:true, ...db[chat] };
  // Old format: if it was true/false, respect it, else OFF
  if(typeof db[chat]==="boolean") return { on:db[chat], voice:false, mimic:true };
  return { on:false, voice:false, mimic:true };
}
function setCfg(chat, db, patch){ const cur=getCfg(chat,db); db[chat]={...cur,...patch}; save(db); }

function learnStyle(t){
  if(!t || t.length<3 || t.length>300) return;
  if(t.startsWith(".")||t.startsWith("/")||t.startsWith("!")) return;
  const s=loadJson(STYLE_FILE,{samples:[],words:{},laugh:"lol",emojiStyle:"low"});
  s.samples.push(t); if(s.samples.length>80) s.samples=s.samples.slice(-80);
  if(/lmao|lmfao/i.test(t)) s.laugh="lmao"; else if(/lol/i.test(t)) s.laugh="lol"; else if(/😂/.test(t)) s.laugh="😂";
  for(const w of t.toLowerCase().split(/\s+/)){ if(w.length>3) s.words[w]=(s.words[w]||0)+1; }
  saveJson(STYLE_FILE,s);
}
function getStylePrompt(){
  const s=loadJson(STYLE_FILE,{samples:[],words:{}});
  if(!s.samples.length) return "Talk like a cool Nigerian youth on WhatsApp, plain English, casual, short, not robot.";
  const top=Object.entries(s.words).sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x[0]).join(", ");
  const ex=s.samples.slice(-10).map(x=>`"${x}"`).join("\n");
  return `OWNER STYLE - COPY VIBE ONLY:\nCommon words: ${top}\nLaugh: ${s.laugh}\nExamples:\n${ex}\nRULE: If owner short, you short. If owner no emoji, you no emoji.`;
}
function getMemory(chat){ return loadJson(MEMORY_FILE,{})[chat]||[]; }
function addMemory(chat,role,text){ const mem=loadJson(MEMORY_FILE,{}); if(!mem[chat]) mem[chat]=[]; mem[chat].push({role,text:String(text).slice(0,200)}); if(mem[chat].length>20) mem[chat]=mem[chat].slice(-20); saveJson(MEMORY_FILE,mem); }
function getOwnerStickers(){ try{ fs.mkdirSync(STICKER_DIR,{recursive:true}); return fs.readdirSync(STICKER_DIR).filter(f=>f.endsWith(".webp")).map(f=>path.join(STICKER_DIR,f)); }catch{ return []; } }
function getOwnerVoices(){ try{ fs.mkdirSync(VOICE_DIR,{recursive:true}); return fs.readdirSync(VOICE_DIR).filter(f=>f.endsWith(".ogg")||f.endsWith(".mp3")).map(f=>path.join(VOICE_DIR,f)); }catch{ return []; } }

// --- HUMAN REPLY + RULES & REGULATIONS ---
async function humanReply(userText, userName, chat){
  const key=getKey(); if(!key) throw new Error("NO_GROQ_KEY");
  const style=getStylePrompt();
  const hist=getMemory(chat);
  const memPrompt = hist.length ? `\nPAST CHAT:\n${hist.map(h=>`${h.role}: ${h.text}`).join("\n")}` : "";
  const system = `You are FACELESS X MD, a WhatsApp chatbot assistant for Faceless. You talk like a real human friend on WhatsApp, NOT like a robot assistant.

${style}
${memPrompt}

STYLE RULES:
- Plain English only. No "Hello! How can I assist", "As an AI", "Great question", "Certainly", "Feel free to ask".
- Short: 1-2 lines most times. Max 3 lines. No essay, no bullet list unless user begs for list.
- Contractions: I'm, you're, don't, can't, gonna. Use owner's laugh style.
- 0-1 emoji max. Most replies NO emoji.
- Hi -> "hey, what's up?" / "heyy you good?"
- Don't know -> "hmm not sure tbh"
- Vary replies, don't repeat same phrase.

RULES & REGULATIONS - MUST FOLLOW:
1. NO hacking, NO cracking, NO bypass, NO spam tools, NO boom/crash commands.
2. NO illegal: no fraud, no fake documents, no drugs, no weapons.
3. NO hate, NO harassment, NO sexual content, NO explicit stuff.
4. NO leaking private info, NO passwords, NO OTP.
5. If user asks illegal/harmful -> reply short human: "nah can't help with that one, let's talk something else." No lecture.
6. If user asks "are you a bot / are you human?" -> be honest: "I'm Faceless chatbot, I just talk like him." NEVER claim you are the real human owner.
7. Respect user, no insult even if user rude. Just say "lol calm down" and change topic.
8. Educational purposes only. If unsure, say so.

User: ${userName||"friend"}.`;

  let last=null;
  for(const model of [...new Set(MODELS)]){
    try{
      const r=await axios.post("https://api.groq.com/openai/v1/chat/completions",{model,messages:[{role:"system",content:system},{role:"user",content:userText}],temperature:0.9,max_tokens:200,top_p:0.95,frequency_penalty:0.5},{headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},timeout:20000});
      let out=r.data?.choices?.[0]?.message?.content?.trim()||"";
      if(!out) continue;
      return out;
    }catch(e){ last=e; const st=e.response?.status; if(st===401) throw new Error("INVALID_GROQ_KEY"); if(st===404) continue; if(st===429) throw new Error("GROQ_RATE_LIMIT"); }
  }
  throw last||new Error("GROQ_ALL_FAILED");
}

// --- VOICE NOTE - More human: Owner VN first, then human TTS voices ---
async function sendVoiceReply(sock, from, m, text){
  const voices=getOwnerVoices();
  // If owner saved real VNs, use one for short replies - sounds 100% like owner
  if(voices.length && text.length<35 && Math.random()<0.25){
    const v=voices[Math.floor(Math.random()*voices.length)];
    await sock.sendMessage(from,{audio:fs.readFileSync(v),mimetype:"audio/ogg; codecs=opus",ptt:true},{quoted:m});
    return true;
  }
  // Human TTS - rotate voices so it doesn't sound same robot every time
  const humanVoices=["Brian","Matthew","Joanna","Amy","Emma","Aria"];
  const voice=humanVoices[Math.floor(Math.random()*humanVoices.length)];
  try{
    const r=await axios.get(`https://api.streamelements.com/kappa/v2/speech?voice=${voice}&text=${encodeURIComponent(text)}`,{responseType:"arraybuffer",timeout:20000});
    await sock.sendMessage(from,{audio:Buffer.from(r.data),mimetype:"audio/mpeg",ptt:true},{quoted:m});
    return true;
  }catch(e){ console.log("[VN FAIL]",e.message); return false; }
}

module.exports = {
  name:"chatbot", aliases:["chat","cb","autochat"], desc:"Chatbot V3 - DM + Group control, Human, Rules, Voice", category:"AI", ownerOnly:false,
  load, save, humanReply,

  onMessage: async (ctx) => {
    try{
      const {sock,m,from,sender,text,isOwner}=ctx||{};
      if(!sock||!m) return false;
      if(m.key?.fromMe) return false;
      const isGroup=from?.endsWith("@g.us");
      const isDM=from?.endsWith("@s.whatsapp.net")||from?.endsWith("@lid");
      const db=load(); const cfg=getCfg(from,db);

      const senderIsOwner = isOwner || digits(sender)===digits(sock.user?.id) || digits(sender)===digits(sock.user?.lid);
      if(senderIsOwner && text && !text.startsWith(".")) learnStyle(text);

      // Save owner sticker / VN sent to bot DM
      if(m.message?.stickerMessage && senderIsOwner){
        try{ fs.mkdirSync(STICKER_DIR,{recursive:true}); const buf=await sock.downloadMediaMessage(m); if(buf) fs.writeFileSync(path.join(STICKER_DIR,`sticker_${Date.now()}.webp`),buf); }catch{}
        return true;
      }
      if(m.message?.audioMessage && senderIsOwner && isDM){
        try{ fs.mkdirSync(VOICE_DIR,{recursive:true}); const buf=await sock.downloadMediaMessage(m); if(buf){ fs.writeFileSync(path.join(VOICE_DIR,`voice_${Date.now()}.ogg`),buf); await sock.sendMessage(from,{text:"got your VN, saved am. i go use your voice style"}, {quoted:m}); } }catch{}
        return true;
      }

      if(!getKey()) return false;
      if(!text && !m.message?.stickerMessage) return false;
      const prefix=globalThis.botPrefix||".";
      if(text && text.trim().startsWith(prefix)) return false;
      if(!isGroup && !isDM) return false;

      // --- FIXED CONTROL ---
      // DM: must be ON via .chatbot on, else NO reply
      // Group: must be ON via .chatbot on, AND must tag bot
      if(!cfg.on) return false;

      if(isGroup){
        const ctxInfo=m.message?.extendedTextMessage?.contextInfo||m.message?.imageMessage?.contextInfo||{};
        const mentioned=ctxInfo.mentionedJid||[];
        const botIds=[digits(sock.user?.id),digits(sock.user?.lid)].filter(Boolean);
        const tagged=mentioned.some(j=>botIds.includes(digits(j)));
        const replyToBot=ctxInfo.participant && botIds.includes(digits(ctxInfo.participant));
        const saidFaceless=/faceless/i.test(text||"");
        if(!tagged && !replyToBot && !saidFaceless) return false;
      }

      let userName="friend";
      try{ if(isGroup){ const meta=await sock.groupMetadata(from); const p=meta.participants.find(x=>digits(x.id)===digits(sender)||digits(x.lid)===digits(sender)); userName=p?.notify||m.pushName||"friend"; } else userName=m.pushName||"friend"; }catch{ userName=m.pushName||"friend"; }

      if(m.message?.stickerMessage){
        const list=getOwnerStickers();
        if(list.length){ await sock.sendMessage(from,{sticker:fs.readFileSync(list[Math.floor(Math.random()*list.length)])},{quoted:m}); return true; }
      }
      const inputText=text||"sent a sticker";
      addMemory(from,"user",inputText);
      try{ await sock.sendPresenceUpdate("composing",from); }catch{}
      await new Promise(r=>setTimeout(r, 700+Math.random()*1000));
      const replyText=await humanReply(inputText,userName,from);
      addMemory(from,"bot",replyText);
      await new Promise(r=>setTimeout(r, Math.min(800+replyText.length*12,2500)));
      try{ await sock.sendPresenceUpdate("paused",from); }catch{}

      const wantVN = cfg.voice || /send (vn|voice|voice note)|voice note/i.test(inputText);
      if(wantVN){
        const ok=await sendVoiceReply(sock,from,m,replyText);
        if(ok) return true;
      }
      await sock.sendMessage(from,{text:replyText},{quoted:m});
      return true;
    }catch(e){ console.log("[CHATBOT ERROR]",e.message); return false; }
  },

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply,isOwner;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply,isOwner}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; isOwner=ctx.isOwner; }
    if(!reply) reply=async(t)=>await sock.sendMessage(from,{text:t},{quoted:m});
    const sub=(args[0]||"status").toLowerCase();
    const db=load(); const cfg=getCfg(from,db);
    const isGroup=from?.endsWith("@g.us");

    if(["on","off"].includes(sub)){
      // Group: only admin/owner can turn on/off
      if(isGroup){
        let isAdmin=false;
        try{ const meta=await sock.groupMetadata(from); const p=meta.participants.find(x=>digits(x.id)===digits(sender)||digits(x.lid)===digits(sender)); if(p && (p.admin==="admin"||p.admin==="superadmin")) isAdmin=true; }catch{}
        if(!isAdmin && !isOwner) return reply("only group admins fit turn chatbot on/off for this group.");
      }
      setCfg(from,db,{on:sub==="on"});
      return reply(sub==="on" ? "chatbot is ON ✅\n\nDM: i go reply everything.\nGroup: i go reply ONLY when you tag me.\n\n.chatbot voice on = VN replies" : "chatbot is OFF for this chat. I no go reply again until you do .chatbot on");
    }
    if(sub==="voice"){ const v=(args[1]||"on").toLowerCase(); setCfg(from,db,{voice:v==="on"}); return reply(v==="on" ? "voice note replies ON 🎙️\ni go send VN like human sometimes." : "voice note replies OFF."); }
    if(sub==="mimic"){ const v=(args[1]||"on").toLowerCase(); setCfg(from,db,{mimic:v==="on"}); return reply(`mimic ${v==="on"?"ON - i go talk like you":"OFF"}`); }
    if(sub==="forget"){ const mem=loadJson(MEMORY_FILE,{}); delete mem[from]; saveJson(MEMORY_FILE,mem); return reply("forgot everything for this chat. fresh start."); }
    if(sub==="vn"){
      if(!getKey()) return reply("no GROQ key - check Render Env GROQ_API_KEY");
      const out=await humanReply(args.slice(1).join(" ")||"hey", m.pushName||"friend", from);
      const ok=await sendVoiceReply(sock,from,m,out);
      return ok ? reply(`sent VN: "${out}"`) : reply(out);
    }
    if(sub==="status"){
      const style=loadJson(STYLE_FILE,{samples:[]});
      return reply(`chatbot V3 - human + rules + voice 🧑\n\nstatus: ${cfg.on?"ON ✅":"OFF ❌"}\nvoice: ${cfg.voice?"ON 🎙️":"OFF"}\ngroq: ${getKey()?"✅ Render Env":"❌ missing"}\nlearned: ${style.samples.length} msgs\nstickers: ${getOwnerStickers().length} | voices: ${getOwnerVoices().length}\n\n.chatbot on - DM/Group ON\n.chatbot off - OFF\n.chatbot voice on - VN replies\n.chatbot forget - clear memory\n.chatbot vn hello - force VN`);
    }
    if(sub==="stickers") return reply(`stickers: ${getOwnerStickers().length}\nvoices: ${getOwnerVoices().length}\n\nsend sticker / VN to bot DM to add more.`);
    const text=args.join(" ");
    if(!text) return reply("chat with me: .chatbot hey what's up?");
    if(!getKey()) return reply("no GROQ key in Render Env - add GROQ_API_KEY and restart");
    try{ const out=await humanReply(text, m.pushName||"friend", from); return reply(out); }catch{ return reply("hmm glitch, try again."); }
  }
};
