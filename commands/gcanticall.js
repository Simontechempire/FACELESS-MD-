"use strict";
// Commands/gcanticall.js - FACELESS X MD - FIXED
// .gcanticall on / off / status - Reject non-admin group calls

const fs = require("fs");
const path = require("path");
const DIR = "./database";

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function getFile(botId){ return path.join(DIR, `gcanticall_${botId}.json`); }
function load(botId){ try{ const f=getFile(botId); if(!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return {}; } }
function save(botId,data){ fs.mkdirSync(DIR,{recursive:true}); fs.writeFileSync(getFile(botId), JSON.stringify(data,null,2)); }

function getParticipantIds(p){
  const s=new Set();
  for(const v of [p?.id, p?.lid, p?.phoneNumber, p?.jid, p?.pn]){ const d=digits(v); if(d) s.add(d); }
  return [...s];
}

async function getGroupInfo(sock, chat){
  try{
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin=false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean));
    for(const p of metadata.participants){
      if(p.admin==="admin" || p.admin==="superadmin"){
        for(const id of getParticipantIds(p)) admins.add(id);
        if(getParticipantIds(p).some(id=>botIds.has(id))) botAdmin=true;
      }
    }
    return { metadata, admins, botAdmin };
  }catch{ return { metadata:null, admins:new Set(), botAdmin:false }; }
}

// FIXED: Caller extraction - Baileys call object: c.from = caller, c.chatId/groupJid = group
function extractCaller(c){
  // In Baileys v7: c.from = caller JID, c.chatId = group JID for group calls
  // c.participants = list of participants in call
  let callerJid = c.from || c.caller || c.peerJid || c.participant || null;
  // If from is group, try participants[0]
  if(callerJid && String(callerJid).endsWith("@g.us")){
    if(Array.isArray(c.participants) && c.participants.length){
      for(const p of c.participants){
        const cand = typeof p==="string" ? p : (p?.id || p?.jid || p?.participant);
        if(cand && !String(cand).endsWith("@g.us")){ callerJid=cand; break; }
      }
    }
    if(String(callerJid).endsWith("@g.us")) callerJid=null;
  }
  return callerJid;
}

const attached = new WeakSet();
function attachEngine(sock){
  if(!sock || attached.has(sock)) return;
  attached.add(sock);

  sock.ev.on('call', async (calls) => {
    try{
      for(const c of calls){
        try{
          if(c.status && c.status!=="offer" && c.status!=="ringing") continue;
          // Group call detection
          const chat = c.chatId || c.groupJid || c.from;
          const isGroupCall = c.isGroup===true || !!c.groupJid || String(c.chatId||"").endsWith("@g.us") || String(c.groupJid||"").endsWith("@g.us");
          if(!isGroupCall) continue;
          const groupJid = c.groupJid || c.chatId;
          if(!groupJid || !String(groupJid).endsWith("@g.us")) continue;

          const botId = digits(sock.user?.id);
          const db = load(botId);
          if(!db[groupJid]?.enabled) continue;

          const callerJid = extractCaller(c);
          if(!callerJid) continue;
          const callerDigits = digits(callerJid);
          if(!callerDigits || callerDigits===digits(sock.user?.id)) continue;

          const { metadata, admins } = await getGroupInfo(sock, groupJid);
          // Admin exempt
          if(admins.has(callerDigits)) continue;
          // Owner exempt
          const ownerList = [...(global.config?.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
          if(ownerList.includes(callerDigits)) continue;
          // If any admin is in call, don't reject (admin started it)
          if(Array.isArray(c.participants)){
            let adminInCall=false;
            for(const p of c.participants){
              const pid = digits(typeof p==="string"?p:(p?.id||p?.jid||""));
              if(pid && admins.has(pid)) adminInCall=true;
            }
            if(adminInCall) continue;
          }

          // FIXED: rejectCall(callId, callerJid) - Baileys expects full JID
          const fullCallerJid = callerJid.includes("@") ? callerJid : callerDigits+"@s.whatsapp.net";
          try{
            await sock.rejectCall(c.id, fullCallerJid);
            console.log(`[GCANTICALL] Rejected group call from ${callerDigits} in ${groupJid}`);
          }catch(e){
            console.log(`[GCANTICALL REJECT FAIL]`, e.message);
            // Try alternate JID format
            try{ await sock.rejectCall(c.id, callerDigits+"@lid"); }catch{}
          }

          const offenderP = metadata?.participants?.find(p=>getParticipantIds(p).includes(callerDigits));
          const offenderJid = offenderP?.id || fullCallerJid;
          await sock.sendMessage(groupJid, { text:`🚫 @${callerDigits} calling the group is not allowed.`, mentions:[offenderJid] }).catch(()=>{});
        }catch(e){ console.log(`[GCANTICALL] ${e.message}`); }
      }
    }catch{}
  });
  console.log(`✅ GCANTICALL ENGINE ATTACHED`);
}

module.exports = {
  name: "gcanticall",
  aliases: ["anticallgc","groupanticall","nogccall"],
  desc: "Anti group call - reject non-admin group calls + warn",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a,b) => { try{ const sock=a?.sock||a; if(sock) attachEngine(sock); }catch{} },

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply,number;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply,number}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; number=ctx.number; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};
    if(!number) number=digits(sock.user?.id);
    attachEngine(sock);

    const chat=from;
    if(!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const info = await getGroupInfo(sock, chat);
    const senderIds = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
    const isSenderAdmin = m?.isAdmin===true || [...senderIds].some(id=>info.admins.has(id));
    const mainOwners = [...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
    const isBotOwner = m?.key?.fromMe || isOwner || [...senderIds].some(d=>mainOwners.includes(d));
    if(!isSenderAdmin && !isBotOwner) return reply("⛔ Only group admins and bot owners can configure this.");

    const botId = digits(number);
    const db = load(botId);
    if(!db[chat]) db[chat]={enabled:false};
    const action=(args[0]||"status").toLowerCase();

    if(action==="on"){
      db[chat].enabled=true; save(botId,db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📵 *GC ANTICALL ON*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Non-admin group calls will be rejected\n┃ ├╼⟡ Caller will be warned: "calling the group is not allowed"\n┃ ├╼⟡ Admins exempt ✅\n┃ ├╼⟡ Bot Admin: ${info.botAdmin?"YES ✅":"NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if(action==="off"){
      db[chat].enabled=false; save(botId,db);
      return reply("❌ GC Anticall disabled. Group calls allowed for all.");
    }
    if(action==="status"){
      const s=db[chat]||{};
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📵 *GC ANTICALL*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${s.enabled?"✅ ON":"❌ OFF"}\n┃ ├╼⟡ Bot Admin: ${info.botAdmin?"YES ✅":"NO ❌"}\n┃ ├╼⟡ You Admin: ${isSenderAdmin?"YES ✅":"NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .gcanticall on\n┃ ├╼⟡ .gcanticall off\n┃ ├╼⟡ .gcanticall status\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    return reply("❌ Use: .gcanticall on / off / status");
  }
};
