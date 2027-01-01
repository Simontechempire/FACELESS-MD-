// Globalstatus - FIXED - Same format as Ghosttag (CommonJS) so loader go see am
// .globalstatus hello
// .globalstatus --test hello

function toSC(s) {
  const mp = {
    a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',
    h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',
    o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'s',t:'ᴛ',u:'ᴜ',
    v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
  };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}

// ===== STATUS PILL 💜 - LIKE THE ONE YOU CIRCLED =====
// That chocolate pill for top-right = Reaction Sticker Pill
// This one go show 💜 pill for top-right, same place, same style
const STATUS_PILL = "💜";

// ===== SAME OWNER HELPERS AS YOUR GHOSTTAG - THIS IS WHY GHOSTTAG WORKS =====
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

module.exports = {
  name: "globalstatus",
  aliases: ["poststatus", "mystatus", "global", "broadcast"],
  desc: "Post to all group status",
  category: "Group",
  ownerOnly: true,
  execute: async (a, b, c) => {
    // ===== SAME EXECUTE STYLE AS GHOSTTAG - FIX FOR NOT RESPONDING =====
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    const chat = from || m?.chat || m?.key?.remoteJid;

    try {
      // ===== OWNER CHECK - SAME AS GHOSTTAG =====
      if (!isAnyOwner(sock, m, sender, config)) {
        return await reply(`🔐 ${toSC('owner only')}`);
      }

      const testMode = args?.[0] === '--test';
      const messageArgs = testMode ? args.slice(1) : args;
      const text = messageArgs.join(' ') || m?.quoted?.text || '';

      const q = m?.quoted?.message || m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const isImage = !!(m?.message?.imageMessage || q?.imageMessage);
      const isVideo = !!(m?.message?.videoMessage || q?.videoMessage);

      if (!text && !isImage && !isVideo) {
        return await reply(`${toSC('usage')}:\n.globalstatus hello\n.globalstatus --test hello\n.globalstatus --test (reply to media)`);
      }

      // ===== REPLY NOW - SO E NEVER LOOK LIKE NOT RESPONDING =====
      await reply(`📡 ${toSC('posting to group status, please wait...')}`);

      // ===== DOWNLOAD MEDIA =====
      let buffer = null;
      if (isImage || isVideo) {
        try {
          const { downloadMediaMessage } = require('@whiskeysockets/baileys');
          let target = m?.message?.imageMessage || m?.message?.videoMessage ? m : m?.quoted;
          if (!target && m?.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
            const ctx = m.message.extendedTextMessage.contextInfo;
            target = { key: { remoteJid: chat, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage };
          }
          if (!target) throw new Error('Could not locate media');
          buffer = await downloadMediaMessage(target, 'buffer', {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
          buffer = Buffer.from(buffer);
        } catch (e) {
          return await reply(`❌ ${toSC('media download failed')}\n${e.message}`);
        }
      }

      // ===== GET GROUPS =====
      let groups = [];
      try {
        if (typeof sock.groupFetchAllParticipating === 'function') {
          const all = await sock.groupFetchAllParticipating();
          groups = Object.values(all || {});
        }
      } catch (e) { console.log('[GROUP FETCH FAIL]', e.message); }
      if (!groups.length && sock.groups) {
        try { groups = Object.values(sock.groups || {}).filter(g => g?.id?.endsWith('@g.us')); } catch {}
      }
      if (!groups.length) return await reply(`❌ ${toSC('no groups found')}`);
      if (testMode) groups = groups.slice(0, 1);

      let sent = 0;
      let failed = 0;
      let lastError = "";

      for (const g of groups) {
        const gid = g.id || g;
        try {
          let content;
          if (isImage) content = { image: buffer, caption: text };
          else if (isVideo) content = { video: buffer, caption: text, mimetype: 'video/mp4' };
          else content = { text };

          // ===== POST TO GROUP STATUS - WITH 💜 PILL LIKE THE ONE YOU CIRCLED =====
          // We pass STATUS_PILL as reaction sticker option, so WhatsApp go show white pill for top-right with 💜 + v
          // Same position as chocolate pill for MOONLIGHT CLUB status
          let posted = null;
          const pillOptions = { groupStatus: true, statusReaction: STATUS_PILL, reactionSticker: STATUS_PILL };
          if (typeof sock.sendGroupStatus === 'function') {
            try { posted = await sock.sendGroupStatus(gid, content, pillOptions); }
            catch { posted = await sock.sendGroupStatus(gid, content); }
          } else {
            posted = await sock.sendMessage(gid, content, pillOptions);
          }
          sent++;
          console.log('[GROUP STATUS SENT]', g.subject || gid);

          // ===== 💜 PILL - TAP TO REACT =====
          // This react na wetin make the pill show for viewers.
          // Viewers go tap the 💜 pill for top-right, e go send 💜 to you privately, like chocolate pill.
          if (posted?.key) {
            try {
              await new Promise(r => setTimeout(r, 800));
              await sock.sendMessage(gid, { react: { text: STATUS_PILL, key: posted.key } }, { groupStatus: true });
            } catch {}
          }

          await new Promise(r => setTimeout(r, 1500));

        } catch (err) {
          lastError = err?.message || String(err);
          console.log('[GROUP STATUS FAILED]', gid, lastError);
          // ===== FALLBACK FOR OLD BAILEYS =====
          try {
            const { generateWAMessageContent, generateWAMessageFromContent } = require('@whiskeysockets/baileys');
            const inner = await generateWAMessageContent(
              isImage ? { image: buffer, caption: text } : isVideo ? { video: buffer, caption: text, mimetype: 'video/mp4' } : { text },
              { upload: sock.waUploadToServer, logger: sock.logger || console }
            );
            const outer = generateWAMessageFromContent(gid, { groupStatusMessageV2: { message: inner } }, { userJid: sock.user?.id });
            await sock.relayMessage(gid, outer.message, { messageId: outer.key.id, additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true', origin: 'group_status' } }] });
            sent++;
            if (outer?.key) {
              try { await sock.sendMessage(gid, { react: { text: STATUS_PILL, key: outer.key } }, { groupStatus: true }); } catch {}
            }
          } catch (e2) { failed++; lastError = e2?.message || lastError; }
        }
      }

      const resultText = testMode ? 'test request sent to one group' : 'group status requests sent';
      return await reply(
        `📡 ${toSC(resultText)}\n${toSC('groups')}: ${sent}/${groups.length}\n${toSC('failed')}: ${failed}` +
        (failed ? `\n${toSC('last error')}: ${lastError}` : "") +
        `\n\n${toSC('check the group info status section to verify')}`
      );

    } catch (err) {
      console.log('[GLOBAL STATUS ERROR]', err);
      try { await reply(`❌ ${toSC('global status error')}\n${err.message}`); } catch {}
    }
  }
};
