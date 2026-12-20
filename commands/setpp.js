"use strict";
// Commands/setpp.js - FACELESS X MD - FIXED
// Set bot profile picture - Send image + .setpp / Reply to image

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function getSenderIds(m,sender){
  const s=new Set();
  const add=(v)=>{ const d=digits(v); if(d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function isAnyOwner(sock,m,sender,config,isOwner){
  if(m?.key?.fromMe || m?.fromMe) return true;
  if(isOwner) return true;
  const ids=getSenderIds(m,sender);
  if(sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid))))) return true;
  const list=[...(config?.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
  for(const id of ids) if(list.includes(id)) return true;
  return false;
}

module.exports = {
  name: "setpp",
  aliases: ["setprofile","setpic","botpp"],
  desc: "Set bot profile picture - FIXED",
  category: "Owner",
  ownerOnly: true,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};
    if(!isAnyOwner(sock,m,sender,config,isOwner)) return reply("🔐 Owner only.");

    // Get image: own > quoted > m.quoted (loader)
    let target=null;
    const msg=m.message||{};
    const ctxInfo=msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || {};
    const q=ctxInfo.quotedMessage;
    const unwrap=(x)=>{
      if(!x) return null;
      if(x.imageMessage) return { imageMessage: x.imageMessage };
      if(x.viewOnceMessage?.message?.imageMessage) return { imageMessage: x.viewOnceMessage.message.imageMessage };
      if(x.viewOnceMessageV2?.message?.imageMessage) return { imageMessage: x.viewOnceMessageV2.message.imageMessage };
      if(x.ephemeralMessage?.message?.imageMessage) return { imageMessage: x.ephemeralMessage.message.imageMessage };
      return null;
    };
    const ownImg = msg.imageMessage || msg.viewOnceMessage?.message?.imageMessage || msg.viewOnceMessageV2?.message?.imageMessage || null;
    if(ownImg){
      target=m;
    } else if(unwrap(q)){
      target={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant||ctxInfo.participantAlt||sender, participantAlt:ctxInfo.participantAlt, fromMe:false }, message: unwrap(q) };
    } else if(m.quoted){
      target=m.quoted;
    }
    if(!target){
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *SET PP*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Usage:\n┃ ├╼⟡ Send an image with caption .setpp\n┃ ├╼⟡ Reply to an image + .setpp\n┃ ├╼⟡ Only bot owner can use this\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    try{
      await reply("⏳ Setting bot profile picture, please wait...");
      // FIXED: sock.downloadMediaMessage, not Baileys helper
      const buffer = await sock.downloadMediaMessage(target, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
      const buf = Buffer.from(buffer);
      if(!buf.length) return reply("❌ Could not download image. Try again.");
      if(buf.length > 5*1024*1024) return reply("❌ Image too big (>5MB). Use smaller image.");
      await sock.updateProfilePicture(sock.user.id, buf);
      const senderJid = sender?.includes("@") ? sender : (m.key.participant || m.key.participantAlt || m.key.remoteJid);
      await sock.sendMessage(from, {
        text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🖼️ *PROFILE PICTURE UPDATED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *FACELESS X MD*\n┃ ╼⟡  🧸 Bot profile picture changed\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Changed by: @${digits(sender)}\n┃ ├╼⟡ Status: ✅ Success\n┗━━━━━━━━━━━━━━━━━❍`,
        mentions: [senderJid]
      }, {quoted:m});
    }catch(e){
      console.log("[SETPP ERROR]", e.message);
      return reply(`❌ Failed to set profile picture.\nReason: ${String(e.message||e).slice(0,200)}\nMake sure image is JPG/PNG and try again.`);
    }
  }
};
