"use strict";
// Commands/vv.js - FACELESS X MD - FIXED V2
// Reply to view-once OR normal -> resend as NORMAL
// Image / Video / Voice / Audio / Text - Owner Only

function toSC(v){
  const mp={a:"ᴀ",b:"ʙ",c:"ᴄ",d:"ᴅ",e:"ᴇ",f:"ғ",g:"ɢ",h:"ʜ",i:"ɪ",j:"ᴊ",k:"ᴋ",l:"ʟ",m:"ᴍ",n:"ɴ",o:"ᴏ",p:"ᴘ",q:"ǫ",r:"ʀ",s:"ꜱ",t:"ᴛ",u:"ᴜ",v:"ᴠ",w:"ᴡ",x:"x",y:"ʏ",z:"ᴢ"};
  return String(v).toLowerCase().split("").map(c=>mp[c]||c).join("");
}
function digits(v){ return String(v||"").split("@")[0].replace(/\D/g,""); }
function normalizeOwners(v){ if(!v) return []; return (Array.isArray(v)?v:[v]).map(digits).filter(Boolean); }
function isOwnerCheck(sock,m,sender,isOwner,config={}){
  if(isOwner===true || m?.isOwner===true) return true;
  if(m?.key?.fromMe || m?.fromMe) return true;
  const senderIds=[digits(sender),digits(m?.sender),digits(m?.key?.participant),digits(m?.key?.remoteJid)].filter(Boolean);
  const botIds=[digits(sock?.user?.id),digits(sock?.user?.lid),digits(sock?.user?.jid)].filter(Boolean);
  if(senderIds.some(id=>botIds.includes(id))) return true;
  const owners=[...normalizeOwners(config?.mainOwner),...normalizeOwners(config?.ownerNumber),...normalizeOwners(config?.ownerNumbers),...normalizeOwners(config?.owners),...normalizeOwners(process.env.MAIN_OWNER),...normalizeOwners(process.env.OWNER_NUMBER)];
  return senderIds.some(id=>owners.includes(id));
}
function unwrapMessage(message){
  let cur=message;
  for(let i=0;i<12;i++){
    if(!cur || typeof cur!=="object") break;
    const w = cur.ephemeralMessage?.message || cur.viewOnceMessage?.message || cur.viewOnceMessageV2?.message || cur.viewOnceMessageV2Extension?.message || cur.documentWithCaptionMessage?.message || cur.editedMessage?.message;
    if(!w) break;
    cur=w;
  }
  return cur;
}
// FIXED: Now detects TEXT too, not only media
function getContent(message){
  const content=unwrapMessage(message);
  if(!content) return null;
  // 1. Media first
  for(const type of ["image","video","audio"]){
    const key=`${type}Message`;
    if(content[key]) return { type, message: content[key], content, isViewOnce: !!(message?.viewOnceMessage || message?.viewOnceMessageV2 || message?.viewOnceMessageV2Extension) };
  }
  // 2. Text - view-once text / normal text / caption
  const text = content.conversation || content.extendedTextMessage?.text || content.imageMessage?.caption || content.videoMessage?.caption || content.documentMessage?.caption || "";
  if(text) return { type:"text", message:{ text }, content, isViewOnce: !!(message?.viewOnceMessage || message?.viewOnceMessageV2) };
  // 3. Sticker -> treat as image
  if(content.stickerMessage) return { type:"sticker", message: content.stickerMessage, content };
  // 4. Document
  if(content.documentMessage) return { type:"document", message: content.documentMessage, content };
  return null;
}
function getContextInfo(message){
  const content=unwrapMessage(message);
  if(!content) return null;
  const possible=[content.extendedTextMessage?.contextInfo, content.imageMessage?.contextInfo, content.videoMessage?.contextInfo, content.audioMessage?.contextInfo, content.documentMessage?.contextInfo, content.stickerMessage?.contextInfo];
  return possible.find(Boolean)||null;
}
function makeQuotedMessage(m, ctxInfo){
  const chat=m?.key?.remoteJid || m?.chat || m?.from;
  if(ctxInfo?.quotedMessage){
    return { message: ctxInfo.quotedMessage, key:{ remoteJid:chat, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false } };
  }
  const quoted=m?.quoted;
  if(quoted?.message && quoted?.key) return { message: quoted.message, key: quoted.key };
  if(quoted?.message) return { message: quoted.message, key: quoted.key || { remoteJid:chat, id:quoted.id, participant:quoted.participant, fromMe:false } };
  if(quoted?.imageMessage || quoted?.videoMessage || quoted?.audioMessage || quoted?.viewOnceMessage || quoted?.viewOnceMessageV2 || quoted?.conversation){
    return { message: quoted, key: quoted.key || { remoteJid:chat, id:quoted.id, participant:quoted.participant, fromMe:false } };
  }
  return null;
}

module.exports = {
  name: "vv",
  aliases: ["viewonce","vo","toview","tonormal"],
  desc: "Reply to view-once -> resend as NORMAL image/video/voice/text - Owner Only",
  category: "Download",
  ownerOnly: true,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply,isOwner,config;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply,isOwner,config}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.key?.remoteJid||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; isOwner=ctx.isOwner; config=ctx.config; }
    if(!sock||!m||!from) return;
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:String(t)},{quoted:m});
    if(!isOwnerCheck(sock,m,sender,isOwner,config||{})) return reply(`> ${toSC("Owner only")}`);

    try{
      const ctxInfo=getContextInfo(m.message);
      const quotedMessage=makeQuotedMessage(m, ctxInfo);
      if(!quotedMessage?.message) return reply(`> ${toSC("Reply directly to view-once / image / video / voice / text")}`);

      const content=getContent(quotedMessage.message);
      if(!content) return reply(`> ${toSC("The quoted message has no image, video, voice or text")}`);

      // --- TEXT: No download needed, just resend as NORMAL text ---
      if(content.type==="text"){
        await sock.sendMessage(from, { text: `> ${toSC("View once opened - normal text")}\n\n${content.message.text}` }, {quoted:m});
        try{ if(m.key) await sock.sendMessage(from,{react:{text:"👀",key:m.key}}); }catch{}
        return;
      }

      await reply(`⏳ ${toSC("Downloading media...")}`);

      let buffer=null;
      try{
        buffer = Buffer.from(await sock.downloadMediaMessage(quotedMessage, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage }));
      }catch(e){
        console.log("[VV] sock.download failed, trying downloadContentFromMessage:", e.message);
        try{
          const { downloadContentFromMessage } = await import("@whiskeysockets/baileys");
          const stream = await downloadContentFromMessage(content.message, content.type==="sticker"?"image":content.type);
          const chunks=[];
          for await (const chunk of stream) chunks.push(Buffer.from(chunk));
          buffer = Buffer.concat(chunks);
        }catch(e2){ throw new Error(`Both download methods failed: ${e.message} / ${e2.message}`); }
      }
      if(!Buffer.isBuffer(buffer) || buffer.length < 100) throw new Error("Downloaded media is empty or incomplete.");

      const mediaObject=content.message;
      const caption=`> ${toSC("View once opened - normal")}`;

      // FIXED: Force NORMAL output - no viewOnce flag, no viewOnceMessage wrapper
      if(content.type==="image"){
        await sock.sendMessage(from, { image:buffer, mimetype: mediaObject.mimetype||"image/jpeg", caption }, {quoted:m});
      } else if(content.type==="video"){
        await sock.sendMessage(from, { video:buffer, mimetype: mediaObject.mimetype||"video/mp4", caption }, {quoted:m});
      } else if(content.type==="sticker"){
        await sock.sendMessage(from, { image:buffer, mimetype:"image/png", caption }, {quoted:m});
      } else if(content.type==="document"){
        await sock.sendMessage(from, { document:buffer, mimetype: mediaObject.mimetype||"application/octet-stream", fileName: mediaObject.fileName || "document" }, {quoted:m});
      } else {
        // Audio / Voice Note - keep ptt if it was voice note, else normal audio
        await sock.sendMessage(from, { audio:buffer, mimetype: mediaObject.mimetype||"audio/ogg; codecs=opus", ptt: Boolean(mediaObject.ptt) }, {quoted:m});
      }
      try{ if(m.key) await sock.sendMessage(from,{react:{text:"👀",key:m.key}}); }catch{}
    }catch(e){
      console.error("[VV ERROR]", e?.stack||e);
      return reply(`❌ ${toSC("Could not download this media")}\n${String(e?.message||"Unknown").slice(0,180)}\n\n> ${toSC("Make sure the original message is still available.")}`);
    }
  }
};
