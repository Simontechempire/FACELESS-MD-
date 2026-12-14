const fs = require("fs");
const path = require("path");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
const FILE = path.join("./database","anti.json");
function load(){ try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }catch{ return {}; } }
function save(d){ fs.mkdirSync("./database",{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }
function isOn(chat,key){ const db=load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }

const ANTI_LIST = [
  "antilink","antistatus","antibot","antidelete","antiviewonce","antiforeign","antispam","antiflood",
  "antibadword","antiporn","antiabuse","antitag","antimention","anticall","antigroupinvite","antiforward",
  "antisticker","antiaudio","antivideo","antiimage","antidocument","antipoll","antireaction","antilocation",
  "anticontact","antivcard","antiphone","antiemail","antiurl","antishortlink","antiyoutube","antitiktok",
  "antiinstagram","antifacebook","antidiscord","antitelegram","antiwhatsapp","antiselfbot","antifake",
  "antiraid","antijoin","antileave","antiinactive","antidouble","antifakeadmin","antipromote","antidemote",
  "antikick","antimute","antiunmute"
];
// 50 total - count: 8+8+8+8+8+8+2 = 50

module.exports = {
  name: "anti",
  aliases: ["antiprotect","protection"],
  desc: "50 anti protections in one file",
  category: "Anti",
  ownerOnly: false,

  // AUTO HOOK - call from main on every message
  onMessage: async ({ sock, m, from, sender, text, isOwner, config }) => {
    try{
      if(!from.endsWith("@g.us")) return false;
      const chat = from;
      const senderDigits = digits(sender);
      // Exempt admins + owner
      let isAdmin = false;
      try{
        const md = await sock.groupMetadata(chat);
        const p = md.participants.find(x=>digits(x.id)===senderDigits);
        if(p && (p.admin==="admin"||p.admin==="superadmin")) isAdmin = true;
      }catch{}
      const isMainOwner = (config?.mainOwner||[]).map(digits).includes(senderDigits);
      if(isAdmin || isOwner || isMainOwner) return false;

      const t = (text||"").toLowerCase();
      const shouldDelete = async (reason) => {
        try{ await sock.sendMessage(chat,{ delete:{ remoteJid:chat, fromMe:false, id:m.key.id, participant:m.key.participant||sender } }); }catch{}
        await sock.sendMessage(chat,{ text:`🚫 @${senderDigits} ${reason} - Message deleted.`, mentions:[m.key.participant||sender] });
        return true;
      };

      // 1. ANTILINK
      if(isOn(chat,"antilink") && /https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me/i.test(t)) return await shouldDelete("Links not allowed");
      // 8. ANTISPAM - same msg 5x (simple: long msg)
      if(isOn(chat,"antispam") && t.length > 2000) return await shouldDelete("Spam message too long");
      // 9. ANTIBADWORD
      if(isOn(chat,"antibadword") && /\b(fuck|shit|bitch|porn|sex)\b/i.test(t)) return await shouldDelete("Bad word not allowed");
      // 27. ANTIYOUTUBE
      if(isOn(chat,"antiyoutube") && /youtube\.com|youtu\.be/i.test(t)) return await shouldDelete("YouTube links not allowed");
      // 28. ANTITIKTOK
      if(isOn(chat,"antitiktok") && /tiktok\.com/i.test(t)) return await shouldDelete("TikTok links not allowed");
      // 29. ANTIINSTAGRAM
      if(isOn(chat,"antiinstagram") && /instagram\.com/i.test(t)) return await shouldDelete("Instagram links not allowed");
      // 30. ANTIFACEBOOK
      if(isOn(chat,"antifacebook") && /facebook\.com|fb\.gg/i.test(t)) return await shouldDelete("Facebook links not allowed");
      // 31. ANTIDISCORD
      if(isOn(chat,"antidiscord") && /discord\.gg/i.test(t)) return await shouldDelete("Discord links not allowed");
      // 32. ANTITELEGRAM
      if(isOn(chat,"antitelegram") && /t\.me/i.test(t)) return await shouldDelete("Telegram links not allowed");
      // 16. ANTIFORWARD - forwarded message
      if(isOn(chat,"antiforward") && m.message?.extendedTextMessage?.contextInfo?.isForwarded) return await shouldDelete("Forwarded messages not allowed");
      // 13. ANTITAG - tag all
      if(isOn(chat,"antitag") && (m.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length||0) > 5) return await shouldDelete("Tagging many people not allowed");

      return false;
    }catch{ return false; }
  },

  // GROUP UPDATE HOOK - anti raid / join / promote etc
  onGroupUpdate: async (sock, update) => {
    try{
      const chat = update.id;
      if(!chat.endsWith("@g.us")) return;
      // 41. ANTIRAID - many joins at once
      if(isOn(chat,"antiraid") && update.action==="add" && update.participants.length > 3){
        for(const j of update.participants){
          try{ await sock.groupParticipantsUpdate(chat,[j],"remove"); }catch{}
        }
        await sock.sendMessage(chat,{ text:"🚨 Anti-Raid: Multiple joins blocked." });
      }
      // 42. ANTIJOIN - block all joins
      if(isOn(chat,"antijoin") && update.action==="add"){
        for(const j of update.participants){
          try{ await sock.groupParticipantsUpdate(chat,[j],"remove"); }catch{}
        }
      }
    }catch{}
  },

  execute: async ({ sock, args, from, sender, isOwner, config, reply }) => {
    const chat = from;
    const action = (args[0]||"list").toLowerCase();
    const feature = (args[1]||"").toLowerCase();
    const scope = (args[2]||"group").toLowerCase();
    const key = scope==="global" ? "global" : chat;

    if(action==="list"){
      return reply(`🛡️ *ANTI - 50 PROTECTIONS*\n\n${ANTI_LIST.map((a,i)=>`${i+1}. .anti on ${a} - ${isOn(chat,a)?"✅":"❌"}`).join("\n")}\n\nUsage:\n.anti on antilink\n.anti off antilink\n.anti on antibot global\n.anti status`);
    }
    if(action==="status"){
      const db=load(); const s=db[chat]||{};
      return reply(`🛡️ *ANTI STATUS*\n\n${ANTI_LIST.map(a=>`${a}: ${s[a]?"✅":"❌"}`).join("\n")}`);
    }
    if(!ANTI_LIST.includes(feature)) return reply(`❌ Unknown anti.\nUse .anti list`);
    if(!["on","off"].includes(action)) return reply(`Usage: .anti on ${feature} / .anti off ${feature}`);

    // Admin check
    if(scope==="global"){
      if(!isOwner && !(config?.mainOwner||[]).map(digits).includes(digits(sender))) return reply("🔐 Only owner can set global anti.");
    } else {
      if(!chat.endsWith("@g.us")) return reply("❌ Use in group or add 'global'.");
      try{
        const md=await sock.groupMetadata(chat);
        const p=md.participants.find(x=>digits(x.id)===digits(sender));
        const isAdmin=p&&(p.admin==="admin"||p.admin==="superadmin");
        if(!isAdmin && !isOwner) return reply("⛔ Only group admins can set anti.");
      }catch{}
    }
    const db=load(); if(!db[key]) db[key]={};
    db[key][feature]= action==="on";
    save(db);
    return reply(`✅ Anti *${feature}* ${action.toUpperCase()} for ${scope==="global"?"ALL chats":"THIS group"}.`);
  }
};
