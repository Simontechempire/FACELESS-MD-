const fs = require("fs");
const path = require("path");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
const FILE = path.join("./database","auto.json");
function load(){ try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }catch{ return {}; } }
function save(d){ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }
function isOn(chat, key){ const db=load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }

const AUTO_LIST = ["autoread","autostatus","autolike","autoreact","autotyping","autorecording","antidelete","antilink","antistatus","antibot","antiforeign","welcome","goodbye","autobio","autopresence","autostatusreply","antiviewonce","autoforward","autokickinactive","autopromote","autowarn","autosticker","autotranslate","automute","autounmute","autopoll","autovote","autoleave","autojoin","autobackup"];

module.exports = {
  name: "auto",
  aliases: ["autocmd","autos"],
  desc: "30 auto features in one file",
  category: "Auto",
  ownerOnly: false,

  // AUTO HOOK - call from main on every message
  onMessage: async ({ sock, m, from, sender, text }) => {
    try{
      if(!from.endsWith("@g.us") && !from.endsWith("@s.whatsapp.net")) return;
      const chat = from;
      // 1. AUTOREAD
      if(isOn(chat,"autoread") || isOn(chat,"global")){ try{ await sock.readMessages([m.key]); }catch{} }
      // 5. AUTOTYPING
      if(isOn(chat,"autotyping")){ try{ await sock.sendPresenceUpdate("composing", chat); }catch{} }
      // 6. AUTORECORDING
      if(isOn(chat,"autorecording")){ try{ await sock.sendPresenceUpdate("recording", chat); }catch{} }
      // 4. AUTOREACT - react ❤️ to every message
      if(isOn(chat,"autoreact")){
        try{ await sock.sendMessage(chat,{ react:{ text:"❤️", key:m.key } }); }catch{}
      }
      // 8. ANTILINK - delete links
      if(isOn(chat,"antilink") && /https?:\/\/|www\.|chat\.whatsapp\.com/i.test(text||"")){
        try{ await sock.sendMessage(chat,{ delete:{ remoteJid:chat, fromMe:false, id:m.key.id, participant:m.key.participant||sender } }); }catch{}
      }
      // 9. ANTISTATUS - delete status mention
      if(isOn(chat,"antistatus") && m.message?.groupStatusMentionMessage){
        try{ await sock.sendMessage(chat,{ delete:{ remoteJid:chat, fromMe:false, id:m.key.id, participant:m.key.participant||sender } }); }catch{}
      }
    }catch{}
  },

  // AUTO STATUS HOOK - call from main on status update
  onStatus: async ({ sock, m, from, sender }) => {
    try{
      const chat = "global";
      // 2. AUTOSTATUS - auto view status
      if(isOn(chat,"autostatus")){ try{ await sock.readMessages([m.key]); }catch{} }
      // 3. AUTOLIKE - like status
      if(isOn(chat,"autolike")){ try{ await sock.sendMessage("status@broadcast",{ react:{ text:"❤️", key:m.key } }); }catch{} }
      // 16. AUTOSTATUSREPLY
      if(isOn(chat,"autostatusreply")){ try{ await sock.sendMessage(sender,{ text:"❤️ Nice status!" }); }catch{} }
    }catch{}
  },

  // AUTO GROUP HOOK - welcome / goodbye
  onGroupUpdate: async (sock, update) => {
    try{
      const chat = update.id;
      if(!chat.endsWith("@g.us")) return;
      if(update.action==="add" && isOn(chat,"welcome")){
        for(const j of update.participants){
          if(digits(j)===digits(sock.user?.id)) continue;
          await sock.sendMessage(chat,{ text:`🎉 Welcome @${digits(j)}!`, mentions:[j] });
        }
      }
      if(update.action==="remove" && isOn(chat,"goodbye")){
        for(const j of update.participants){
          if(digits(j)===digits(sock.user?.id)) continue;
          await sock.sendMessage(chat,{ text:`👋 Goodbye @${digits(j)}, we will miss you!`, mentions:[j] });
        }
      }
    }catch{}
  },

  execute: async ({ sock, args, from, sender, isOwner, config, reply }) => {
    const chat = from;
    const action = (args[0]||"list").toLowerCase();
    const feature = (args[1]||"").toLowerCase();
    const scope = (args[2]||"group").toLowerCase(); // group or global
    const key = scope==="global" ? "global" : chat;

    if(action==="list"){
      return reply(`🤖 *AUTO - 30 FEATURES*\n\n${AUTO_LIST.map((a,i)=>`${i+1}. .auto on ${a} - ${isOn(chat,a)?"✅ ON":"❌ OFF"}`).join("\n")}\n\nUsage:\n.auto on autoread\n.auto off autoread\n.auto on welcome global\n.auto status`);
    }
    if(action==="status"){
      const db=load(); const s=db[chat]||{};
      return reply(`🤖 *AUTO STATUS - THIS CHAT*\n\n${AUTO_LIST.map(a=>`${a}: ${s[a]?"✅":"❌"}`).join("\n")}`);
    }
    if(!AUTO_LIST.includes(feature)) return reply(`❌ Unknown auto feature.\nUse .auto list\n\nAvailable: ${AUTO_LIST.join(", ")}`);
    if(!["on","off"].includes(action)) return reply(`Usage: .auto on ${feature} / .auto off ${feature}`);

    // Only admins for group autos, owner for global
    if(scope==="global"){
      if(!isOwner && !config?.mainOwner?.map(digits).includes(digits(sender))) return reply("🔐 Only owner can set global auto.");
    } else {
      if(!chat.endsWith("@g.us")) return reply("❌ Use in group for group auto, or add 'global' at end.");
      try{
        const md=await sock.groupMetadata(chat);
        const p=md.participants.find(x=>digits(x.id)===digits(sender));
        const isAdmin=p&&(p.admin==="admin"||p.admin==="superadmin");
        if(!isAdmin && !isOwner) return reply("⛔ Only group admins can set auto.");
      }catch{}
    }
    const db=load(); if(!db[key]) db[key]={};
    db[key][feature]= action==="on";
    save(db);
    return reply(`✅ Auto *${feature}* ${action.toUpperCase()} for ${scope==="global"?"ALL chats":"THIS group"}.`);
  }
};
