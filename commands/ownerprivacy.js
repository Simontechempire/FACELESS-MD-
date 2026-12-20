"use strict";
// FACELESS X MD - OWNER PRIVACY SYSTEM - FIXED
// File: Commands/ownerprivacy.js - DO NOT save as owner.js (conflict)
// Commands: .ownerinfo / .setowner / .setstatusprivacy / .blockuser etc.

const fs = require("fs");
const path = require("path");

const DB_DIR = path.join(process.cwd(), "database");
const DB_FILE = path.join(DB_DIR, "owner.json");
const DEFAULTS = { ownerName:"Faceless", ownerNumber:"", about:"Powered By Faceless Tech" };

function loadDB(){
  try{
    if(!fs.existsSync(DB_FILE)){ fs.mkdirSync(DB_DIR,{recursive:true}); fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULTS,null,2)); }
    return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(DB_FILE,"utf8")) };
  }catch(e){ console.error("[OWNER] DB error:", e); return {...DEFAULTS}; }
}
function saveDB(d){ fs.mkdirSync(DB_DIR,{recursive:true}); fs.writeFileSync(DB_FILE, JSON.stringify(d,null,2)); }
function getJid(n){ const clean=String(n||"").replace(/\D/g,""); if(clean.length<7) return null; return `${clean}@s.whatsapp.net`; }
function normalizePrivacy(v){
  const a={ all:"all", everyone:"all", contacts:"contacts", contact:"contacts", nobody:"none", none:"none", blacklist:"contact_blacklist", contact_blacklist:"contact_blacklist", whitelist:"contact_whitelist", contact_whitelist:"contact_whitelist" };
  return a[String(v||"").toLowerCase()];
}
async function callMethod(sock, method, value, reply){
  if(typeof sock[method]!=="function") return reply(`❌ Your Baileys version does not support ${method}(). Update @whiskeysockets/baileys to 7.2.4`);
  try{ await sock[method](value); return reply(`✅ Successfully updated ${method.replace("update","")}.`); }
  catch(e){ console.error(`[OWNER] ${method}:`, e); return reply(`❌ Failed: ${e.message}`); }
}

const HELP = `╭━━〔 👑 FACELESS OWNER PANEL 〕━━╮
┃
┃ 👤 OWNER INFORMATION
┃ .ownerinfo
┃ .setowner <name>
┃ .setownernumber <number>
┃ .setabout <text>
┃
┃ 🔒 WHATSAPP PRIVACY
┃ .setstatusprivacy <mode>
┃ .setprofileprivacy <mode>
┃ .setlastseen <mode>
┃ .setonline <mode>
┃ .setreadreceipts <mode>
┃ .setgroupprivacy <mode>
┃
┃ ⚙️ PROFILE SETTINGS
┃ .setbotname <name>
┃ .setbotstatus <text>
┃
┃ 🚫 BLOCK MANAGEMENT
┃ .blockuser <number>
┃ .unblockuser <number>
┃ .blocklist
┃
┃ ⏳ MESSAGES
┃ .setdisappearing <off|24h|7d|90d>
┃
┃ 📌 PRIVACY MODES
┃ all / contacts / none
┃ contact_blacklist / contact_whitelist
┃
┃ .ownerhelp
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯
Powered By Faceless Tech`;

module.exports = {
  // FIXED: name is ownerprivacy, NOT owner - so it doesn't overwrite owner.js
  name: "ownerprivacy",
  aliases: ["ownerinfo","ownerhelp","setowner","setownernumber","setstatusprivacy","setprofileprivacy","setlastseen","setonline","setreadreceipts","setgroupprivacy","setabout","setbotname","setbotstatus","blockuser","unblockuser","blocklist","setdisappearing"],
  description: "Owner information and WhatsApp privacy manager",
  category: "Owner",
  ownerOnly: true,

  execute: async (a,b,c) => {
    // FIXED: Support BOTH loader styles - (ctx) and (sock,m,ctx)
    let sock,from,sender,args,reply,isOwner,command;
    if(a && a.sock){ ({sock,from,sender,args=[],reply,isOwner}=a); command = a.command || a.cmd || a.name || "ownerprivacy"; }
    else if(a && typeof a==="object" && (a.sock || a.from)){ ({sock,from,sender,args=[],reply,isOwner}=a); command = a.command || a.cmd || "ownerprivacy"; }
    else { sock=a; const m=b; const ctx=c||{}; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; args=ctx.args||[]; reply=ctx.reply||m?.reply; isOwner=ctx.isOwner||m?.isOwner; command=ctx.command||ctx.cmd||"ownerprivacy"; }

    // If loader called via alias, command = alias name. If called via .ownerprivacy <sub>, use sub
    // FIXED: If user typed .ownerprivacy setstatusprivacy, args[0] is the sub-command
    if(command==="ownerprivacy" && args.length && ["setowner","setownernumber","setabout","setstatusprivacy","setprofileprivacy","setlastseen","setonline","setreadreceipts","setgroupprivacy","setbotname","setbotstatus","blockuser","unblockuser","blocklist","setdisappearing","ownerinfo","ownerhelp"].includes(String(args[0]).toLowerCase())){
      command = String(args[0]).toLowerCase();
      args = args.slice(1);
    }
    // If command is still ownerprivacy with no sub, show help
    if(!reply) reply=async(t)=>await sock.sendMessage(from,{text:t},{quoted:b});
    if(!isOwner){
      // Also check fromMe / loader isOwner flag
      if(!(b?.key?.fromMe || b?.fromMe)) return reply("❌ This command is only available to the bot owner.");
    }
    if(!sock) return reply("❌ WhatsApp socket is unavailable.");

    command = String(command||"ownerprivacy").toLowerCase().replace(/^\./,"");
    const db = loadDB();
    const input = args.join(" ").trim();
    const mode = String(args[0]||"").toLowerCase();

    if(["ownerhelp","help"].includes(command) || (command==="ownerprivacy" && !input)) return reply(HELP);
    if(["ownerprivacy","ownerinfo"].includes(command) && !input){
      const number=db.ownerNumber||"";
      const contact=number?`https://wa.me/${number.replace(/\D/g,"")}`:"Not configured";
      return reply(`╭━━〔 👑 OWNER INFORMATION 〕━━╮\n┃ Name: ${db.ownerName}\n┃ Number: ${number||"Not configured"}\n┃ Contact: ${contact}\n┃ About: ${db.about}\n╰━━━━━━━━━━━━━━━━━━━━╯`);
    }
    if(command==="setowner"){
      if(!input) return reply("Usage: .setowner Faceless");
      db.ownerName=input; saveDB(db); return reply(`✅ Owner name saved: ${input}`);
    }
    if(command==="setownernumber"){
      const number=input.replace(/\D/g,"");
      if(number.length<7||number.length>15) return reply("Usage: .setownernumber 234XXXXXXXXXX");
      db.ownerNumber=number; saveDB(db); return reply(`✅ Owner contact number saved: ${number}`);
    }
    if(command==="setabout"){
      if(!input) return reply("Usage: .setabout Your about text");
      try{ await sock.updateProfileStatus(input); db.about=input; saveDB(db); return reply("✅ WhatsApp About updated."); }catch(e){ return reply(`❌ Could not update About: ${e.message}`); }
    }

    const privacyCommands={ setstatusprivacy:"updateStatusPrivacy", setprofileprivacy:"updateProfilePicturePrivacy", setlastseen:"updateLastSeenPrivacy", setonline:"updateOnlinePrivacy", setreadreceipts:"updateReadReceiptsPrivacy", setgroupprivacy:"updateGroupsAddPrivacy" };
    if(privacyCommands[command]){
      const privacy=normalizePrivacy(mode);
      if(!privacy) return reply(`Usage: .${command} all|contacts|none|contact_blacklist|contact_whitelist`);
      return callMethod(sock, privacyCommands[command], privacy, reply);
    }
    if(command==="setbotname"){
      if(!input) return reply("Usage: .setbotname Faceless MD");
      if(input.length>25) return reply("❌ Max 25 chars for profile name.");
      try{ await sock.updateProfileName(input); return reply("✅ WhatsApp profile name updated."); }catch(e){ return reply(`❌ Could not update profile name: ${e.message}`); }
    }
    if(command==="setbotstatus"){
      if(!input) return reply("Usage: .setbotstatus Your status");
      try{ await sock.updateProfileStatus(input); return reply("✅ WhatsApp profile status updated."); }catch(e){ return reply(`❌ Could not update status: ${e.message}`); }
    }
    if(command==="blockuser"){
      const jid=getJid(args[0]); if(!jid) return reply("Usage: .blockuser 234XXXXXXXXXX");
      try{ await sock.updateBlockStatus(jid,"block"); return reply(`✅ Blocked ${jid}`); }catch(e){ return reply(`❌ Block failed: ${e.message}`); }
    }
    if(command==="unblockuser"){
      const jid=getJid(args[0]); if(!jid) return reply("Usage: .unblockuser 234XXXXXXXXXX");
      try{ await sock.updateBlockStatus(jid,"unblock"); return reply(`✅ Unblocked ${jid}`); }catch(e){ return reply(`❌ Unblock failed: ${e.message}`); }
    }
    if(command==="blocklist"){
      try{
        const list=await sock.fetchBlocklist();
        if(!list?.length) return reply("Your WhatsApp blocklist is empty.");
        return reply("╭━━〔 🚫 BLOCKLIST 〕━━╮\n"+list.map((jid,i)=>`${i+1}. ${jid}`).join("\n")+"\n╰━━━━━━━━━━━━━━━━╯");
      }catch(e){ return reply(`❌ Could not fetch blocklist: ${e.message}`); }
    }
    if(command==="setdisappearing"){
      const durations={ off:0, "24h":86400, "7d":604800, "90d":7776000 };
      const duration=durations[mode];
      if(duration===undefined) return reply("Usage: .setdisappearing off|24h|7d|90d");
      try{
        if(typeof sock.updateDefaultDisappearingMode!=="function") return reply("❌ Your Baileys version does not support this setting.");
        await sock.updateDefaultDisappearingMode(duration);
        return reply("✅ Default disappearing-message timer updated.");
      }catch(e){ return reply(`❌ Could not update timer: ${e.message}`); }
    }
    return reply("❌ Unknown owner command. Use .ownerhelp");
  }
};
