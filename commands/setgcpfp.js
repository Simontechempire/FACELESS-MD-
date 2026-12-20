"use strict";
// Commands/setgcpfp.js - FACELESS X MD - FIXED
// Change group picture - Send image + .setgcpfp / Reply to image / URL

const axios = require("axios");

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function getParticipantIds(p){
  const s=new Set();
  for(const v of [p?.id, p?.lid, p?.phoneNumber, p?.jid, p?.pn]){ const d=digits(v); if(d) s.add(d); }
  return [...s];
}

module.exports = {
  name: "setgcpfp",
  aliases: ["setgcpp","setgrouppp","grouppp"],
  desc: "Change group profile picture - FIXED",
  category: "Group",
  ownerOnly: false,

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};

    const chat=from;
    if(!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // Admin check - one metadata call
    let metadata=null;
    try{ metadata=await sock.groupMetadata(chat); }catch{ return reply("❌ Could not load group info. Try again."); }
    const senderIds=new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
    const mainOwners=[...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
    const isBotOwner = m?.key?.fromMe || isOwner || [...senderIds].some(d=>mainOwners.includes(d));
    const senderP = metadata.participants.find(p=>getParticipantIds(p).some(id=>senderIds.has(id)));
    const isSenderAdmin = m?.isAdmin===true || (senderP && (senderP.admin==="admin"||senderP.admin==="superadmin"));
    if(!isSenderAdmin && !isBotOwner) return reply("⛔ Only group admins and bot owners can use this.");
    const botIds=new Set([digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean));
    const botP = metadata.participants.find(p=>getParticipantIds(p).some(id=>botIds.has(id)));
    const botAdmin = botP && (botP.admin==="admin"||botP.admin==="superadmin");
    if(!botAdmin) return reply("❌ Bot must be admin to change group picture.");

    // Get image: own > quoted > URL
    const msg=m?.message||{};
    const ctxInfo = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || {};
    const quotedMsg = ctxInfo.quotedMessage || null;
    const unwrap = (q) => {
      if(!q) return null;
      if(q.imageMessage) return { imageMessage: q.imageMessage };
      if(q.viewOnceMessage?.message?.imageMessage) return { imageMessage: q.viewOnceMessage.message.imageMessage };
      if(q.viewOnceMessageV2?.message?.imageMessage) return { imageMessage: q.viewOnceMessageV2.message.imageMessage };
      if(q.ephemeralMessage?.message?.imageMessage) return { imageMessage: q.ephemeralMessage.message.imageMessage };
      return null;
    };
    const ownImage = msg.imageMessage || msg.viewOnceMessage?.message?.imageMessage || msg.viewOnceMessageV2?.message?.imageMessage || msg.ephemeralMessage?.message?.imageMessage || null;
    const quotedImage = unwrap(quotedMsg);
    const urlArg = args[0] || "";

    if(!ownImage && !quotedImage && !urlArg.startsWith("http")){
      return reply("❌ Usage:\n• Send image + `.setgcpfp`\n• Reply to image + `.setgcpfp`\n• `.setgcpfp https://image-link.jpg`");
    }

    try{
      let buffer=null;
      if(urlArg.startsWith("http")){
        await reply("⏳ Downloading image from link...");
        const r=await axios.get(urlArg,{responseType:"arraybuffer",timeout:30000,headers:{"User-Agent":"Mozilla/5.0"}});
        buffer=Buffer.from(r.data);
      } else if(quotedImage){
        // FIXED: sock.downloadMediaMessage with quoted structure
        const target = { key:{ remoteJid:chat, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message: quotedImage };
        buffer = Buffer.from(await sock.downloadMediaMessage(target, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage }));
      } else {
        // Own image - pass m directly
        buffer = Buffer.from(await sock.downloadMediaMessage(m, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage }));
      }
      if(!buffer?.length) return reply("❌ Failed to download image. Send image again, no be view-once wey don expire.");
      if(buffer.length > 5*1024*1024) return reply("❌ Image too big (>5MB). Use smaller image.");

      await sock.updateProfilePicture(chat, buffer);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ ✅ *GROUP PICTURE UPDATED*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ Group picture changed successfully!\n┗━━━━━━━━━━━━━━━━━❍`);
    }catch(e){
      console.log("[SETGCPFP ERROR]", e?.message||e);
      return reply(`❌ Failed to change group picture.\nReason: ${String(e?.message||e).slice(0,300)}\n\nCheck:\n• Bot na admin?\n• Image na real JPG/PNG? (no be sticker / webp)\n• Try send image again + .setgcpfp`);
    }
  }
};
