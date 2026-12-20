"use strict";
// Commands/gcstatus.js - FACELESS X MD - FIXED
// Post to THIS group status - Text / Image / Video / Audio / VN

const { downloadMediaMessage, generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }
function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('');
}

module.exports = {
  name: 'gcstatus',
  aliases: ['gcpost','gstatus','gctatus'],
  desc: 'Post status to this group only - Text/Audio/VN/Image/Video',
  category: 'Group',
  ownerOnly: false,

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};

    try{
      if(!from || !from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

      // --- FIXED ADMIN CHECK: one metadata call, JID+LID ---
      let metadata=null;
      try{ metadata=await sock.groupMetadata(from); }catch{ return await reply(`❌ ${toSC('could not load group')}`); }
      const senderIds=new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
      const mainOwners=[...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
      const isBotOwner=[...senderIds].some(d=>mainOwners.includes(d)) || m?.key?.fromMe || isOwner;
      const senderP=metadata.participants.find(p=>{
        const ids=[digits(p.id),digits(p.lid),digits(p.phoneNumber)].filter(Boolean);
        return [...senderIds].some(d=>ids.includes(d));
      });
      const isAdmin = m?.isAdmin===true || (senderP && (senderP.admin==="admin"||senderP.admin==="superadmin"));
      if(!isAdmin && !isBotOwner) return await reply(`🔐 ${toSC('only group admins and bot owners')}`);

      // --- FIXED CONTENT: own media first, else quoted, else text ---
      const msg=m.message||{};
      const ctxInfo=msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.audioMessage?.contextInfo || {};
      const qMsg=ctxInfo.quotedMessage||null;

      // Text after .gcstatus: args already excludes command, but if caption was ".gcstatus hello", strip it
      let text=args.join(' ').trim().replace(/^\.gc(status|post|tatus)\s*/i,'').trim();
      if(!text) text = msg.imageMessage?.caption?.replace(/^\.gc(status|post|tatus)\s*/i,'').trim() || msg.videoMessage?.caption?.replace(/^\.gc(status|post|tatus)\s*/i,'').trim() || msg.conversation?.replace(/^\.gc(status|post|tatus)\s*/i,'').trim() || msg.extendedTextMessage?.text?.replace(/^\.gc(status|post|tatus)\s*/i,'').trim() || "";

      let type="text", isPtt=false, targetMsg=null, mediaObj=null;
      if(msg.imageMessage){ type="image"; targetMsg=m; mediaObj=msg.imageMessage; }
      else if(msg.videoMessage){ type="video"; targetMsg=m; mediaObj=msg.videoMessage; }
      else if(msg.audioMessage){ type="audio"; targetMsg=m; mediaObj=msg.audioMessage; isPtt=!!msg.audioMessage.ptt; }
      else if(qMsg?.imageMessage){ type="image"; mediaObj=qMsg.imageMessage; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; if(!text) text=qMsg.imageMessage.caption||""; }
      else if(qMsg?.videoMessage){ type="video"; mediaObj=qMsg.videoMessage; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; if(!text) text=qMsg.videoMessage.caption||""; }
      else if(qMsg?.audioMessage){ type="audio"; mediaObj=qMsg.audioMessage; isPtt=!!qMsg.audioMessage.ptt; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; }
      else if(qMsg?.conversation || qMsg?.extendedTextMessage?.text){ type="text"; if(!text) text=qMsg.conversation||qMsg.extendedTextMessage?.text||""; }

      if(!text && type==="text"){
        return await reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('group status')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ${toSC('usage')}:\n┃ ├╼⟡ .gcstatus hello everyone\n┃ ├╼⟡ Send image + caption .gcstatus\n┃ ├╼⟡ Send voice note + .gcstatus\n┃ ├╼⟡ Send audio + .gcstatus\n┃ ├╼⟡ Reply to image/video/audio + .gcstatus hello\n┗━━━━━━━━━━━━━━━━━❍`);
      }

      let buffer=null;
      if(type!=="text"){
        await reply(`⏳ ${toSC('downloading media...')}`);
        try{
          // FIXED: downloadMediaMessage needs real message object, not fake target for own
          // For quoted, use sock.downloadMediaMessage with the quoted structure
          buffer = await sock.downloadMediaMessage(targetMsg, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
          buffer = Buffer.from(buffer);
        }catch(e){
          console.log('[GCSTATUS DOWNLOAD FAIL]', e.message);
          // Fallback: try downloadMediaMessage helper from Baileys
          try{ buffer = Buffer.from(await downloadMediaMessage(targetMsg, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage })); }catch(e2){ throw new Error('Could not download media - send it again and try'); }
        }
        if(!buffer?.length) throw new Error('Empty media download');
      }

      const contentOptions={ upload: sock.waUploadToServer };
      let inner;
      if(type==="image") inner=await generateWAMessageContent({image:buffer, caption:text}, contentOptions);
      else if(type==="video") inner=await generateWAMessageContent({video:buffer, caption:text, mimetype:'video/mp4'}, contentOptions);
      else if(type==="audio") inner=await generateWAMessageContent({audio:buffer, mimetype:'audio/mpeg', ptt:isPtt}, contentOptions);
      else inner=await generateWAMessageContent({conversation:text}, contentOptions);

      try{
        const outer=generateWAMessageFromContent(from, {
          groupStatusMessageV2: {
            groupJid: from,
            message: inner.message,
            messageContextInfo: { groupMention:{ groupJid: from } }
          }
        }, { userJid: sock.user?.id });
        await sock.relayMessage(from, outer.message, { messageId: outer.key.id });
        return await reply(`✅ ${toSC('posted to group status')}\n${toSC('type')}: ${type.toUpperCase()}${type==="audio"&&isPtt?" (VOICE NOTE)":""}\n${toSC('check group + tab')}`);
      }catch(err){
        console.log('[GCSTATUS V2 FAILED]', err?.message);
        // Fallback: normal group post so it MUST appear
        if(type==="image") await sock.sendMessage(from,{image:buffer, caption:text||"📡 Status"});
        else if(type==="video") await sock.sendMessage(from,{video:buffer, caption:text||"📡 Status", mimetype:'video/mp4'});
        else if(type==="audio") await sock.sendMessage(from,{audio:buffer, mimetype:'audio/mpeg', ptt:isPtt});
        else await sock.sendMessage(from,{text});
        return await reply(`✅ ${toSC('posted to group (normal post - status blocked by whatsapp)')}\n${toSC('type')}: ${type.toUpperCase()}`);
      }
    }catch(err){
      console.log('[GCSTATUS ERROR]', err);
      return await reply(`❌ ${toSC('gcstatus error')}\n${String(err.message||err).slice(0,300)}`);
    }
  }
};
