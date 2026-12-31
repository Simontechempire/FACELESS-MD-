function toSC(s) {
  const mp = {
    a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',
    h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',
    o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'s',t:'ᴛ',u:'ᴜ',
    v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
  };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}

function isOwnerCheck(sock, m) {
  // FIX: Check ALL possible owner fields, not only m.isOwner
  if (m.isOwner || m.isSubBotOwner) return true;
  if (m.key?.fromMe) return true;
  const sender = m.sender || m.key?.participant || m.key?.remoteJid || "";
  const myId = String(sock.user?.id || "").split(":")[0].replace(/\D/g, "");
  const senderNum = String(sender).split(":")[0].replace(/\D/g, "");
  if (myId && senderNum && myId === senderNum) return true;
  // Env owner
  const envOwner = String(process.env.OWNER_NUMBER || "").replace(/\D/g, "");
  if (envOwner && senderNum === envOwner) return true;
  if (globalThis.botOwner && String(globalThis.botOwner).replace(/\D/g, "") === senderNum) return true;
  return false;
}

export default {
  name: 'globalstatus',
  aliases: ['poststatus', 'mystatus', 'global', 'broadcast'],

  execute: async (sock, m, args) => {
    try {
      // ===== FIX OWNER - No more false block =====
      if (!isOwnerCheck(sock, m)) {
        return await sock.sendMessage(m.chat, { text: `🔐 ${toSC('owner only')}` }, { quoted: m });
      }

      const testMode = args?.[0] === '--test';
      const messageArgs = testMode ? args.slice(1) : args;
      const text = messageArgs.join(' ') || m.quoted?.text || '';

      const q = m.quoted?.message || m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const isImage = !!(m.message?.imageMessage || q?.imageMessage);
      const isVideo = !!(m.message?.videoMessage || q?.videoMessage);

      if (!text && !isImage && !isVideo) {
        return await sock.sendMessage(m.chat, {
          text: `${toSC('usage')}:\n.globalstatus hello\n.globalstatus --test hello\n.globalstatus --test (reply to media)`
        }, { quoted: m });
      }

      // ===== REPLY IMMEDIATELY SO IT NEVER LOOKS LIKE "NOT RESPONDING" =====
      await sock.sendMessage(m.chat, { text: `📡 ${toSC('posting to group status, please wait...')}` }, { quoted: m });

      // ===== DOWNLOAD MEDIA - FIXED =====
      let buffer = null;
      if (isImage || isVideo) {
        try {
          const { downloadMediaMessage } = await import('@whiskeysockets/baileys');
          let target = m.message?.imageMessage || m.message?.videoMessage ? m : m.quoted;
          if (!target && m.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
            const ctx = m.message.extendedTextMessage.contextInfo;
            target = { key: { remoteJid: m.chat, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage };
          }
          if (!target) throw new Error('Could not locate media');
          buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
          buffer = Buffer.from(buffer);
        } catch (e) {
          return await sock.sendMessage(m.chat, { text: `❌ ${toSC('media download failed')}\n${e.message}` }, { quoted: m });
        }
      }

      // ===== GET GROUPS - FIXED WITH FALLBACK =====
      let groups = [];
      try {
        if (typeof sock.groupFetchAllParticipating === 'function') {
          const all = await sock.groupFetchAllParticipating();
          groups = Object.values(all || {});
        }
      } catch (e) { console.log('[GROUP FETCH FAIL]', e.message); }

      // Fallback: try cached groups from sock
      if (!groups.length && sock.groups) {
        try { groups = Object.values(sock.groups || {}).filter(g => g?.id?.endsWith('@g.us')); } catch {}
      }

      if (!groups.length) {
        return await sock.sendMessage(m.chat, { text: `❌ ${toSC('no groups found')}` }, { quoted: m });
      }

      if (testMode) groups = groups.slice(0, 1);

      let sent = 0;
      let failed = 0;

      for (const g of groups) {
        try {
          const gid = g.id || g;
          let content;
          if (isImage) content = { image: buffer, caption: text };
          else if (isVideo) content = { video: buffer, caption: text, mimetype: 'video/mp4' };
          else content = { text };

          // ===== NEW BAILEYS V7 METHOD - THIS IS THE FIX =====
          // Old method used generateWAMessageContent + relayMessage manually - broken
          // New method: sendMessage with { groupStatus: true }
          if (typeof sock.sendGroupStatus === 'function') {
            await sock.sendGroupStatus(gid, content);
          } else {
            await sock.sendMessage(gid, content, { groupStatus: true });
          }

          sent++;
          console.log('[GROUP STATUS SENT]', g.subject || gid);
          await new Promise(r => setTimeout(r, 1500));

        } catch (err) {
          failed++;
          console.log('[GROUP STATUS FAILED]', g.id, err?.message || err);
          // Fallback: try old manual method for old Baileys
          try {
            const { generateWAMessageContent, generateWAMessageFromContent } = await import('@whiskeysockets/baileys');
            const inner = await generateWAMessageContent(
              isImage ? { image: buffer, caption: text } : isVideo ? { video: buffer, caption: text, mimetype: 'video/mp4' } : { text },
              { upload: sock.waUploadToServer, logger: sock.logger || console }
            );
            const outer = generateWAMessageFromContent(g.id, { groupStatusMessageV2: { message: inner } }, { userJid: sock.user?.id });
            await sock.relayMessage(g.id, outer.message, { messageId: outer.key.id, additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true', origin: 'group_status' } }] });
            sent++; failed--;
          } catch {}
        }
      }

      const resultText = testMode ? 'test request sent to one group' : 'group status requests sent';
      return await sock.sendMessage(m.chat, {
        text: `📡 ${toSC(resultText)}\n${toSC('groups')}: ${sent}/${groups.length}\n${toSC('failed')}: ${failed}\n\n${toSC('check the group info status section to verify')}`
      }, { quoted: m });

    } catch (err) {
      console.log('[GLOBAL STATUS ERROR]', err);
      return await sock.sendMessage(m.chat, { text: `❌ ${toSC('global status error')}\n${err.message}` }, { quoted: m });
    }
  }
};
