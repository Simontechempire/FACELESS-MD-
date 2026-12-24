import fs from 'fs';
import path from 'path';

function toSC(s){
 const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'s',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
 return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('');
}

function saveSentKey(gid, key){
  try{
    const f = path.join(process.cwd(), 'database', 'last_globalstatus.json');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    let arr = [];
    try{ arr = JSON.parse(fs.readFileSync(f, 'utf8')); }catch{}
    arr.unshift({ key, group: gid, time: Date.now() });
    fs.writeFileSync(f, JSON.stringify(arr.slice(0, 50), null, 2));
  }catch{}
}

export default{
  name:"gstatuss",
  aliases:["fs"],
  execute: async(sock,m,args)=>{
    try{
      if(!m.isOwner && !m.isSubBotOwner) return await sock.sendMessage(m.chat,{text:`⛔ ${toSC("owner only")}`},{quoted:m});
      await sock.sendMessage(m.chat,{react:{text:"📢",key:m.key}});

      const isAll = args[0]?.toLowerCase()==="all";
      const messageArgs = isAll ? args.slice(1) : args;
      const text = messageArgs.join(" ") || m.quoted?.text || "";

      const q = m.quoted?.message || m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const isImage = !!(m.message?.imageMessage || q?.imageMessage);
      const isVideo = !!(m.message?.videoMessage || q?.videoMessage);

      if(!text && !isImage && !isVideo) return await sock.sendMessage(m.chat,{text:`${toSC("usage")}: .gstatus <text> or reply to image/video\n.gstatus all <text> = post to all groups status`},{quoted:m});

      // Download media if any
      let buffer = null;
      if(isImage || isVideo){
        const { downloadMediaMessage } = await import('@whiskeysockets/baileys');
        let target = (m.message?.imageMessage || m.message?.videoMessage) ? m : m.quoted;
        if(!target && m.message?.extendedTextMessage?.contextInfo?.quotedMessage){
          const ctx = m.message.extendedTextMessage.contextInfo;
          target = { key:{ remoteJid:m.chat, id:ctx.stanzaId, participant:ctx.participant }, message:ctx.quotedMessage };
        }
        buffer = Buffer.from(await downloadMediaMessage(target, 'buffer', {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage }));
      }

      const { generateWAMessageContent, generateWAMessageFromContent } = await import('@whiskeysockets/baileys');
      const contentOptions = { upload: sock.waUploadToServer, logger: sock.logger || console, getUrlInfo: async()=>undefined };
      let innerMessage;
      if(isImage) innerMessage = await generateWAMessageContent({ image: buffer, caption: text }, contentOptions);
      else if(isVideo) innerMessage = await generateWAMessageContent({ video: buffer, caption: text, mimetype:'video/mp4' }, contentOptions);
      else innerMessage = await generateWAMessageContent({ text }, contentOptions);

      // Targets: this group OR all groups
      let groups = [m.chat];
      if(isAll){
        try{ const all = await sock.groupFetchAllParticipating(); groups = Object.keys(all || {}); }catch{ groups=[m.chat]; }
      }

      let sent=0, failed=0;
      for(const gid of groups){
        try{
          const outer = generateWAMessageFromContent(gid, { groupStatusMessageV2:{ message: innerMessage } }, { userJid: sock.user?.id });
          await sock.relayMessage(gid, outer.message, { messageId: outer.key.id, additionalNodes:[{ tag:'meta', attrs:{ is_group_status:'true', origin:'group_status' } }] });
          saveSentKey(gid, outer.key);
          sent++;
          console.log('[GCSTATUS SENT]', gid);
          await new Promise(r=>setTimeout(r,1200));
        }catch(e){ failed++; console.log('[GCSTATUS FAILED]', gid, e.message); }
      }

      return await sock.sendMessage(m.chat,{text:`✅ ${toSC("group status posted")}\n${toSC("groups")}: ${sent}/${groups.length}\n${toSC("failed")}: ${failed}\n\n> ${toSC("powered by storm cyber md")}\n> ${toSC("delete with")} .d status`},{quoted:m});
    }catch(e){ console.log('[GCSTATUS ERROR]', e); return await sock.sendMessage(m.chat,{text:`❌ ${toSC("gcstatus error")}\n${e.message}`},{quoted:m}); }
  }
}
