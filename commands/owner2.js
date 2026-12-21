
"use strict";
// FACELESS X MD - OWNER COMMAND SYSTEM - FIXED
// Baileys CommonJS - No eval/exec

const fs = require("fs");
const path = require("path");
const axios = require("axios");

const DB = path.join(process.cwd(), "database");
const OWNER_FILE = path.join(DB, "owners.json");
const BAN_FILE = path.join(DB, "banned.json");
const PREFIX_FILE = path.join(DB, "prefix.json");
const MODE_FILE = path.join(DB, "mode.json");
const START_TIME = globalThis.__BOT_START__ || (globalThis.__BOT_START__ = Date.now());

function digits(v){ return String(v||"").split(":")[0].replace(/@.*$/,"").replace(/\D/g,""); }
function normalizeList(v){ if(!v) return []; return (Array.isArray(v)?v:[v]).map(digits).filter(Boolean); }
function ensureDB(){ fs.mkdirSync(DB,{recursive:true}); }
function readJSON(f,fb){ try{ return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return fb; } }
function writeJSON(f,d){ ensureDB(); fs.writeFileSync(f, JSON.stringify(d,null,2)); }
function readOwners(){ return normalizeList(readJSON(OWNER_FILE,[])); }
function readBans(){ return normalizeList(readJSON(BAN_FILE,[])); }
function saveBans(d){ writeJSON(BAN_FILE,[...new Set(normalizeList(d))]); }
function getSenderIds(m,sender){
  const ids=new Set();
  [sender,m?.sender,m?.key?.participant,m?.key?.participantAlt,m?.key?.remoteJidAlt].forEach(v=>{ const id=digits(v); if(id) ids.add(id); });
  return ids;
}
function getMainOwners(config={}){
  return [...normalizeList(config.mainOwner),...normalizeList(config.owners),...normalizeList(config.ownerNumbers),...normalizeList(process.env.MAIN_OWNER),...normalizeList(process.env.OWNER_NUMBER),...normalizeList(process.env.OWNER)];
}
function isMainOwner(ids,config){ const owners=[...readOwners(),...getMainOwners(config)]; return [...ids].some(id=>owners.includes(id)); }
function isPairedOwner(sock,ids){ if(!sock?.user) return false; const botIds=[sock.user.id,sock.user.lid].map(digits).filter(Boolean); return botIds.some(id=>ids.has(id)); }
function isAnyOwner(sock,m,sender,config){
  if(m?.key?.fromMe || m?.fromMe) return true;
  if(m?.isOwner===true) return true;
  const ids=getSenderIds(m,sender);
  return isPairedOwner(sock,ids) || isMainOwner(ids,config);
}
function formatUptime(ms){
  const s=Math.floor(ms/1000); const d=Math.floor(s/86400); const h=Math.floor((s%86400)/3600); const mi=Math.floor((s%3600)/60); const se=s%60;
  return `${d}d ${h}h ${mi}m ${se}s`;
}
function getContext(m){
  const msg=m?.message||{};
  for(const t of ["extendedTextMessage","imageMessage","videoMessage","documentMessage","stickerMessage","audioMessage"]){ if(msg[t]?.contextInfo) return msg[t].contextInfo; }
  for(const t of ["viewOnceMessage","viewOnceMessageV2"]){ const inner=msg[t]?.message; if(!inner) continue; for(const k of Object.keys(inner)){ if(inner[k]?.contextInfo) return inner[k].contextInfo; } }
  return {};
}
function getTarget(ctx,args){
  if(ctx.mentionedJid?.length) return ctx.mentionedJid[0];
  if(ctx.participantAlt) return ctx.participantAlt;
  if(ctx.participant) return ctx.participant;
  if(args[0]){ const n=digits(args[0]); if(n.length>=7 && n.length<=15) return `${n}@s.whatsapp.net`; }
  return null;
}
function delay(ms){ return new Promise(r=>setTimeout(r,ms)); }
function getPrefix(){ return readJSON(PREFIX_FILE,{}).prefix || globalThis.botPrefix || "."; }

const HELP = `╭━━〔 👑 FACELESS OWNER PANEL 〕━━╮
〔 SYSTEM 〕
.owner help / ping / uptime / runtime / status / stats
.owner restart / shutdown
.owner mode public/private/self
〔 BROADCAST 〕
.owner broadcast <text> / bgroup <text> / bstatus <text>
〔 PROFILE 〕
.owner setpp (reply image) / setbio <text> / setname <name> / getpp @user
〔 USER 〕
.owner block / unblock / ban / unban / banlist / unbanall
.owner check <number> / sendto <number> <msg>
〔 GROUPS 〕
.owner join <link> / leave / allgroups / invite / gcstatus <text>
〔 SETTINGS 〕
.owner setprefix <prefix> / autoread on/off / autostatus on/off
〔 OWNERS 〕
.owner setowner <number> / delowner <number> / listowner
〔 SESSION 〕
.owner getsession / pair <number> / clearsession
〔 DATABASE 〕
.owner backup / clearcache
Powered By Faceless Tech
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯`;

module.exports = {
  name:"owner", aliases:["ownercmd","ocmd"], desc:"Complete owner command system - FIXED", category:"Owner", ownerOnly:false,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!sock||!m||!from) return;
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});
    config=config||{};
    if(!isAnyOwner(sock,m,sender,config)) return reply("🔐 This command is restricted to the bot owner.");

    const sub=String(args[0]||"help").toLowerCase();
    const rest=args.slice(1); const restText=rest.join(" ");
    const ctx=getContext(m);
    const target=getTarget(ctx,rest); const targetNumber=digits(target);

    try{
      if(["help","menu"].includes(sub)) return reply(HELP);
      if(sub==="ping"){
        const start=Date.now();
        const sent=await sock.sendMessage(from,{text:"🏓 Pong!"},{quoted:m});
        const ms=Date.now()-start;
        return sock.sendMessage(from,{text:`🏓 *PONG*\n\n⚡ Speed: ${ms}ms\n⏰ Uptime: ${formatUptime(Date.now()-START_TIME)}`},{quoted:m});
      }
      if(sub==="uptime") return reply(`⏰ *BOT UPTIME*\n\n${formatUptime(Date.now()-START_TIME)}`);
      if(sub==="runtime") return reply(`⏱️ *RUNTIME*\n\nUptime: ${formatUptime(Date.now()-START_TIME)}`);
      if(sub==="restart"){ await reply("♻️ Restarting bot process..."); setTimeout(()=>process.exit(0),1000); return; }
      if(sub==="shutdown"){ await reply("🛑 Shutting down bot..."); setTimeout(async()=>{ try{ await sock.end(); }catch{} process.exit(0); },1000); return; }
      if(sub==="mode"){
        const mode=String(rest[0]||"").toLowerCase();
        if(!["public","private","self"].includes(mode)) return reply("Usage: .owner mode public/private/self");
        globalThis.botMode=mode; writeJSON(MODE_FILE,{mode});
        return reply(`✅ Bot mode set to ${mode}.`);
      }
      if(["broadcast","bc"].includes(sub)){
        if(!restText) return reply("Usage: .owner broadcast <text>");
        const groups=await sock.groupFetchAllParticipating(); let sent=0,failed=0;
        for(const jid of Object.keys(groups)){ try{ await sock.sendMessage(jid,{text:`📣 *FACELESS BROADCAST*\n\n${restText}`}); sent++; }catch{ failed++; } await delay(1000); }
        return reply(`📣 *BROADCAST COMPLETE*\n\nSent: ${sent}\nFailed: ${failed}`);
      }
      if(sub==="bgroup"){
        if(!restText) return reply("Usage: .owner bgroup <text>");
        const groups=await sock.groupFetchAllParticipating(); let sent=0,failed=0;
        for(const jid of Object.keys(groups)){ try{ await sock.sendMessage(jid,{text:restText}); sent++; }catch{ failed++; } await delay(1000); }
        return reply(`✅ Sent: ${sent}\n❌ Failed: ${failed}`);
      }
      if(sub==="bstatus"){
        if(!restText) return reply("Usage: .owner bstatus <text>");
        await sock.sendMessage("status@broadcast",{text:restText});
        return reply("✅ Status update sent.");
      }
      if(sub==="setpp"){
        // FIXED: use sock.downloadMediaMessage, not helper
        let targetMsg=null;
        if(m.message?.imageMessage) targetMsg=m;
        else if(ctx.quotedMessage?.imageMessage) targetMsg={ key:{ remoteJid:from, id:ctx.stanzaId, participant:ctx.participant, fromMe:false }, message: ctx.quotedMessage };
        if(!targetMsg) return reply("Reply to an image with .owner setpp");
        const buffer = await sock.downloadMediaMessage(targetMsg, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
        await sock.updateProfilePicture(sock.user.id, Buffer.from(buffer));
        return reply("✅ Bot profile picture updated.");
      }
      if(sub==="block"||sub==="unblock"){
        if(!target) return reply(`Usage: .owner ${sub} @user`);
        await sock.updateBlockStatus(target, sub==="block"?"block":"unblock");
        return reply(`✅ ${sub==="block"?"Blocked":"Unblocked"} ${target}`);
      }
      if(sub==="ban"){
        if(!targetNumber) return reply("Usage: .owner ban @user");
        const bans=readBans(); if(!bans.includes(targetNumber)) bans.push(targetNumber); saveBans(bans);
        return reply(`✅ Number ${targetNumber} added to bot ban list.`);
      }
      if(sub==="unban"){
        if(!targetNumber) return reply("Usage: .owner unban @user");
        saveBans(readBans().filter(n=>n!==targetNumber));
        return reply(`✅ Number ${targetNumber} removed from bot ban list.`);
      }
      if(sub==="banlist"){
        const bans=readBans(); if(!bans.length) return reply("No banned users.");
        return reply(`🚫 *BANNED USERS*\n\n`+bans.map((n,i)=>`${i+1}. ${n}`).join("\n"));
      }
      if(sub==="unbanall"){ saveBans([]); return reply("✅ All bot bans cleared."); }
      if(sub==="join"){
        const link=rest[0]||""; const match=link.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
        if(!match) return reply("Usage: .owner join https://chat.whatsapp.com/INVITE");
        const jid=await sock.groupAcceptInvite(match[1]);
        return reply(`✅ Joined group: ${jid}`);
      }
      if(sub==="leave"){
        if(!from.endsWith("@g.us")) return reply("Use this command inside a group.");
        await reply("👋 Leaving group..."); await sock.groupLeave(from); return;
      }
      if(["allgroups","grouplist"].includes(sub)){
        const groups=await sock.groupFetchAllParticipating(); const list=Object.values(groups);
        const out=list.map((g,i)=>`${i+1}. ${g.subject||"Unnamed"}\nMembers: ${g.participants?.length||0}\nID: ${g.id}`);
        return reply(`👥 *GROUPS (${list.length})*\n\n`+out.join("\n\n").slice(0,3500));
      }
      if(sub==="del"||sub==="delete"){
        if(!ctx.stanzaId) return reply("Reply to a message with .owner del");
        await sock.sendMessage(from,{ delete:{ remoteJid:from, fromMe:false, id:ctx.stanzaId, participant:ctx.participant } });
        return;
      }
      if(sub==="setprefix"){
        const prefix=rest[0]; if(!prefix||prefix.length>5) return reply("Usage: .owner setprefix !");
        writeJSON(PREFIX_FILE,{prefix}); globalThis.botPrefix=prefix;
        return reply(`✅ Prefix saved: ${prefix}`);
      }
      if(sub==="setbio"){
        if(!restText) return reply("Usage: .owner setbio <bio>");
        await sock.updateProfileStatus(restText); return reply("✅ WhatsApp About updated.");
      }
      if(sub==="setname"){
        if(!restText) return reply("Usage: .owner setname <name>");
        await sock.updateProfileName(restText); return reply("✅ WhatsApp profile name updated.");
      }
      if(sub==="autoread"){
        const v=String(rest[0]||"").toLowerCase(); if(!["on","off"].includes(v)) return reply("Usage: .owner autoread on/off");
        globalThis.autoRead=v==="on"; return reply(`✅ AutoRead ${v.toUpperCase()}.`);
      }
      if(sub==="autostatus"){
        const v=String(rest[0]||"").toLowerCase(); if(!["on","off"].includes(v)) return reply("Usage: .owner autostatus on/off");
        globalThis.autoStatus=v==="on"; return reply(`✅ AutoStatus ${v.toUpperCase()}.`);
      }
      if(sub==="getsession") return reply(`🔑 *SESSION INFORMATION*\n\nBot: ${sock.user?.id||"Unknown"}\nUptime: ${formatUptime(Date.now()-START_TIME)}\nSession credentials remain in your server auth folder.`);
      if(sub==="pair"){
        const number=digits(rest[0]); if(number.length<7||number.length>15) return reply("Usage: .owner pair 2348012345678");
        const code=await sock.requestPairingCode(number);
        return reply(`🔑 *PAIRING CODE*\n\n${code}\n\nWhatsApp → Linked Devices → Link with phone number.`);
      }
      if(sub==="clearsession"){ await reply("⚠️ Logging out this WhatsApp session..."); await sock.logout(); return; }
      // FIXED: delegate to real gcstatus command instead of "not supported"
      if(sub==="gcstatus"){
        if(!from.endsWith("@g.us")) return reply("Use inside a group.");
        try{
          const gc = require("./gcstatus.js");
          return await gc.execute({ sock,m,args:rest,from,sender,config,reply });
        }catch(e){ return reply(`❌ gcstatus failed: ${e.message}`); }
      }
      if(sub==="status") return reply(`🤖 *BOT STATUS*\n\nBot: ${sock.user?.id||"Unknown"}\nUptime: ${formatUptime(Date.now()-START_TIME)}\nMode: ${globalThis.botMode||"public"}\nPrefix: ${getPrefix()}\nBanned: ${readBans().length}`);
      if(sub==="stats"){
        const chats=await sock.groupFetchAllParticipating().catch(()=>({})); const groups=Object.values(chats);
        const members=groups.reduce((t,g)=>t+(g.participants?.length||0),0);
        return reply(`📊 *BOT STATISTICS*\n\nGroups: ${groups.length}\nGroup members: ${members}\nBanned users: ${readBans().length}\nUptime: ${formatUptime(Date.now()-START_TIME)}\nMode: ${globalThis.botMode||"public"}`);
      }
      if(sub==="sendto"){
        const number=digits(rest[0]); const msg=rest.slice(1).join(" ");
        if(number.length<7||!msg) return reply("Usage: .owner sendto 2348012345678 Hello");
        await sock.sendMessage(`${number}@s.whatsapp.net`,{text:msg});
        return reply(`✅ Message sent to ${number}.`);
      }
      if(sub==="getpp"){
        if(!target) return reply("Usage: .owner getpp @user");
        try{
          const url=await sock.profilePictureUrl(target,"image");
          const res=await axios.get(url,{responseType:"arraybuffer",timeout:30000});
          return sock.sendMessage(from,{image:Buffer.from(res.data),caption:`🖼️ Profile picture: ${targetNumber||target}`},{quoted:m});
        }catch{ return reply("❌ Profile picture unavailable or private."); }
      }
      if(sub==="check"||sub==="checknumber"){
        const number=digits(rest[0]); if(number.length<7) return reply("Usage: .owner check 2348012345678");
        const res=await sock.onWhatsApp(`${number}@s.whatsapp.net`);
        if(res?.some(x=>x.exists)) return reply(`✅ ${number} is registered on WhatsApp.`);
        return reply(`❌ ${number} is not registered on WhatsApp.`);
      }
      if(sub==="backup"){
        ensureDB(); const files=fs.readdirSync(DB);
        return reply(`💾 *DATABASE FILES*\n\n`+files.map(f=>`• ${f}`).join("\n")+`\n\nTotal: ${files.length}`);
      }
      if(sub==="setowner"){
        const ids=getSenderIds(m,sender);
        if(!isMainOwner(ids,config)) return reply("🔐 Only the main owner can add other owners.");
        const number=digits(rest[0]||target); if(number.length<7||number.length>15) return reply("Usage: .owner setowner 2348012345678");
        const owners=readOwners(); if(owners.includes(number)) return reply("This number is already an owner.");
        owners.push(number); writeJSON(OWNER_FILE,owners);
        return reply(`✅ Added ${number} as an owner.`);
      }
      if(sub==="listowner"||sub==="owners"){
        const owners=[...new Set([...readOwners(),...getMainOwners(config)])];
        if(!owners.length) return reply("No owners configured.");
        return reply(`👑 *OWNER LIST*\n\n`+owners.map((n,i)=>`${i+1}. ${n}`).join("\n"));
      }
      if(sub==="delowner"||sub==="removeowner"){
        const ids=getSenderIds(m,sender);
        if(!isMainOwner(ids,config)) return reply("🔐 Only the main owner can remove owners.");
        const number=digits(rest[0]||target); if(!number) return reply("Usage: .owner delowner 2348012345678");
        writeJSON(OWNER_FILE, readOwners().filter(x=>x!==number));
        return reply(`✅ Removed ${number} from additional owners.`);
      }
      if(["invite","fetchinvite","link"].includes(sub)){
        if(!from.endsWith("@g.us")) return reply("Use inside a group.");
        const code=await sock.groupInviteCode(from);
        return reply(`🔗 https://chat.whatsapp.com/${code}`);
      }
      if(sub==="clearcache"){
        ensureDB(); const files=fs.readdirSync(DB).filter(f=>/temp|cache/i.test(f)); let del=0;
        for(const f of files){ try{ fs.unlinkSync(path.join(DB,f)); del++; }catch{} }
        return reply(`🧹 Deleted ${del} matching cache files.`);
      }
      if(["eval","exec"].includes(sub)) return reply("🔒 Remote eval and shell execution are disabled for security.");
      return reply("❌ Unknown owner command. Use .owner help");
    }catch(e){
      console.error("[FACELESS OWNER ERROR]", e);
      return reply(`❌ Owner command failed:\n${String(e.message||e).slice(0,300)}`);
    }
  }
};
