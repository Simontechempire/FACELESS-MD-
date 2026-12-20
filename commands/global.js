"use strict";
// Commands/globalstatus.js - FACELESS X MD - FIXED
// Post to ALL groups status - Text / Image / Video / Audio / VN - Owner only

const { generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");

function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('');
}
function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }

module.exports = {
  name: 'globalstatus',
  aliases: ['poststatus','mystatus'],
  desc: 'Post status to all groups - Text/Audio/VN/Image/Video',
  category: 'Owner',
  ownerOnly: true,

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,isOwner,config,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner||m?.isOwner; config=ctx.config; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    if(!config) config={mainOwner:[]};

    try{
      // --- FIXED OWNER CHECK: use loader's isOwner + fromMe + mainOwner list ---
      const senderIds = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
      const mainOwners = [...(config.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
      const isBotOwner = m?.key?.fromMe || isOwner || [...senderIds].some(d=>mainOwners.includes(d) || d===digits(sock.user?.id));
      if(!isBotOwner) return await reply(`🔐 ${toSC('owner only - main + paired')}`);

      let testMode=false, delayMs=1500, exclude=[], cleanArgs=[];
      for(let i=0;i<args.length;i++){
        if(args[i]==='--test') testMode=true;
        else if(args[i]==='--delay' && args[i+1]){ delayMs=parseInt(args[i+1])||1500; i++; }
        else if(args[i]==='--exclude' && args[i+1]){ exclude.push(args[i+1].toLowerCase()); i++; }
        else cleanArgs.push(args[i]);
      }

      // --- FIXED CONTENT: own > quoted, strip .globalstatus from caption ---
      const msg=m.message||{};
      const ctxInfo=msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.audioMessage?.contextInfo || {};
      const qMsg=ctxInfo.quotedMessage||null;
      let text=cleanArgs.join(' ').trim().replace(/^\.globalstatus\s*/i,'').trim();
      if(!text) text = msg.imageMessage?.caption?.replace(/^\.globalstatus\s*/i,'').trim() || msg.videoMessage?.caption?.replace(/^\.globalstatus\s*/i,'').trim() || msg.conversation?.replace(/^\.globalstatus\s*/i,'').trim() || msg.extendedTextMessage?.text?.replace(/^\.globalstatus\s*/i,'').trim() || "";

      let type="text", isPtt=false, targetMsg=null;
      if(msg.imageMessage){ type="image"; targetMsg=m; }
      else if(msg.videoMessage){ type="video"; targetMsg=m; }
      else if(msg.audioMessage){ type="audio"; targetMsg=m; isPtt=!!msg.audioMessage.ptt; }
      else if(qMsg?.imageMessage){ type="image"; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; if(!text) text=qMsg.imageMessage.caption||""; }
      else if(qMsg?.videoMessage){ type="video"; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; if(!text) text=qMsg.videoMessage.caption||""; }
      else if(qMsg?.audioMessage){ type="audio"; isPtt=!!qMsg.audioMessage.ptt; targetMsg={ key:{ remoteJid:from, id:ctxInfo.stanzaId, participant:ctxInfo.participant, fromMe:false }, message:qMsg }; }
      else if(qMsg?.conversation || qMsg?.extendedTextMessage?.text){ type="text"; if(!text) text=qMsg.conversation||qMsg.extendedTextMessage?.text||""; }

      if(!text && type==="text"){
        return await reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('global status')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ${toSC('usage')}:\n┃ ├╼⟡ .globalstatus hello everyone\n┃ ├╼⟡ Send image + caption .globalstatus\n┃ ├╼⟡ Send voice note + .globalstatus\n┃ ├╼⟡ Reply to image/video/audio + .globalstatus hello\n┃ ├╼⟡ .globalstatus --test hello\n┃ ├╼⟡ .globalstatus --delay 3000 hello\n┗━━━━━━━━━━━━━━━━━❍`);
      }

      let buffer=null;
      if(type!=="text"){
        await reply(`⏳ ${toSC('downloading media...')}`);
        try{
          buffer = Buffer.from(await sock.downloadMediaMessage(targetMsg, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage }));
        }catch(e){
          console.log('[GLOBALSTATUS DOWNLOAD FAIL]', e.message);
          throw new Error('Could not download media - send it again and try');
        }
        if(!buffer?.length) throw new Error('Empty media download');
      }

      const contentOptions={ upload: sock.waUploadToServer };
      let inner;
      if(type==="image") inner=await generateWAMessageContent({image:buffer, caption:text}, contentOptions);
      else if(type==="video") inner=await generateWAMessageContent({video:buffer, caption:text, mimetype:'video/mp4'}, contentOptions);
      else if(type==="audio") inner=await generateWAMessageContent({audio:buffer, mimetype:'audio/mpeg', ptt:isPtt}, contentOptions);
      else inner=await generateWAMessageContent({conversation:text}, contentOptions);

      const all = await sock.groupFetchAllParticipating();
      let groups = Object.values(all||{});
      if(exclude.length) groups = groups.filter(g=>!exclude.some(ex=>(g.subject||"").toLowerCase().includes(ex)));
      if(!groups.length) return await reply(`❌ ${toSC('no groups found')}`);
      if(testMode) groups = groups.slice(0,1);
      await reply(`📡 ${toSC('posting to')} ${groups.length} ${toSC('groups...')}\n${toSC('type')}: ${type.toUpperCase()}${type==="audio"&&isPtt?" (VOICE NOTE)":""}\n${toSC('delay')}: ${delayMs}ms`);

      let sent=0, failed=0, fallback=0; const failedGroups=[];
      for(const g of groups){
        let ok=false;
        try{
          const outer = generateWAMessageFromContent(g.id, {
            groupStatusMessageV2: {
              groupJid: g.id,
              message: inner.message,
              messageContextInfo: { groupMention:{ groupJid: g.id } }
            }
          }, { userJid: sock.user?.id });
          await sock.relayMessage(g.id, outer.message, { messageId: outer.key.id });
          ok=true; sent++;
          console.log('[GROUP STATUS SENT]', g.subject||g.id);
        }catch(err){
          console.log('[GROUP STATUS V2 FAILED]', g.id, err?.message);
          try{
            if(type==="image") await sock.sendMessage(g.id, { image:buffer, caption:text||"📡 Status" });
            else if(type==="video") await sock.sendMessage(g.id, { video:buffer, caption:text||"📡 Status", mimetype:'video/mp4' });
            else if(type==="audio") await sock.sendMessage(g.id, { audio:buffer, mimetype:'audio/mpeg', ptt:isPtt });
            else await sock.sendMessage(g.id, { text });
            fallback++; sent++; ok=true;
            console.log('[GROUP STATUS FALLBACK SENT]', g.subject||g.id);
          }catch(e2){ console.log('[GROUP STATUS FALLBACK FAILED]', g.id, e2.message); }
        }
        if(!ok){ failed++; failedGroups.push(g.subject||g.id); }
        await new Promise(r=>setTimeout(r, delayMs));
      }
      return await reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('group status done')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ${toSC('groups')}: ${sent}/${groups.length}\n┃ ${toSC('via status')}: ${sent-fallback}\n┃ ${toSC('via normal post')}: ${fallback}\n┃ ${toSC('failed')}: ${failed}\n${failedGroups.length?`┃ ${toSC('failed groups')}: ${failedGroups.slice(0,5).join(', ')}\n`:''}┃ ${toSC('check group info status section')}\n┗━━━━━━━━━━━━━━━━━❍`);
    }catch(err){
      console.log('[GLOBAL STATUS ERROR]', err);
      return await reply(`❌ ${toSC('global status error')}\n${String(err.message||err).slice(0,300)}`);
    }
  }
};
