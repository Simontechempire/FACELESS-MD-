// Commands/gcstatus.js - Post to THIS group status - NEW Baileys - Text/Audio/VN/Image/Video
const { downloadMediaMessage, generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function toSC(s) {
  const mp = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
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

// ✅ Get media + text from OWN or QUOTED - ALL types
function getContent(m) {
  const msg = m.message || {};
  const ctx = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.audioMessage?.contextInfo || msg.stickerMessage?.contextInfo || null;
  const qMsg = ctx?.quotedMessage || null;

  const ownText = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || "";
  const ownType = msg.imageMessage ? "image" : msg.videoMessage ? "video" : msg.audioMessage ? "audio" : null;

  let qText = "", qType = null;
  if (qMsg) {
    qText = qMsg.conversation || qMsg.extendedTextMessage?.text || qMsg.imageMessage?.caption || qMsg.videoMessage?.caption || "";
    if (qMsg.imageMessage) qType = "image";
    else if (qMsg.videoMessage) qType = "video";
    else if (qMsg.audioMessage) qType = "audio";
  }

  if (ownType) return { type: ownType, text: ownText, target: m, mediaObj: msg[ownType + "Message"] };
  if (qType) return { type: qType, text: qText, target: { key: { remoteJid: m.chat || m.from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: qMsg }, mediaObj: qMsg[qType + "Message"] };
  return { type: "text", text: ownText || qText, target: null, mediaObj: null };
}

module.exports = {
  name: 'gcstatus',
  aliases: ['gcpost', 'gstatus', 'gctatus'],
  desc: 'Post status to this group only - Text/Audio/VN/Image/Video',
  category: 'Group',
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    try {
      if (!from || !from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

      let isSenderAdmin = false;
      if (m?.isAdmin === true) isSenderAdmin = true;
      else {
        try {
          const metadata = await sock.groupMetadata(from);
          const senderIds = getAllSenderIds(m, sender);
          for (const p of metadata.participants) {
            if (p.admin === "admin" || p.admin === "superadmin") {
              const pIds = getAllParticipantIds(p);
              for (const id of senderIds) if (pIds.has(id)) isSenderAdmin = true;
            }
          }
        } catch {}
      }
      if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) {
        return await reply(`🔐 ${toSC('only group admins and bot owners')}`);
      }

      const content = getContent(m);
      const text = args.join(' ') || content.text || "";
      const isPtt = !!m.message?.audioMessage?.ptt || !!content.mediaObj?.ptt;

      if (!text && content.type === "text") {
        return await reply(
          `┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('group status')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n` +
          `┃ ${toSC('usage')}:\n` +
          `┃ ├╼⟡ .gcstatus hello everyone\n` +
          `┃ ├╼⟡ Send image + caption .gcstatus\n` +
          `┃ ├╼⟡ Send voice note + .gcstatus\n` +
          `┃ ├╼⟡ Send audio + .gcstatus\n` +
          `┃ ├╼⟡ Reply to image/video/audio + .gcstatus hello\n` +
          `┗━━━━━━━━━━━━━━━━━❍`
        );
      }

      let buffer = null;
      if (content.type !== "text") {
        await reply(`⏳ ${toSC('downloading media...')}`);
        buffer = await downloadMediaMessage(content.target, 'buffer', {}, {
          logger: sock.logger || { level: "silent" },
          reuploadRequest: sock.updateMediaMessage
        });
        buffer = Buffer.from(buffer);
        if (!buffer.length) throw new Error('Empty media download');
      }

      const contentOptions = { upload: sock.waUploadToServer, logger: sock.logger || console };
      let inner;
      if (content.type === "image") inner = await generateWAMessageContent({ image: buffer, caption: text }, contentOptions);
      else if (content.type === "video") inner = await generateWAMessageContent({ video: buffer, caption: text, mimetype: 'video/mp4' }, contentOptions);
      else if (content.type === "audio") inner = await generateWAMessageContent({ audio: buffer, mimetype: 'audio/mpeg', ptt: isPtt }, contentOptions);
      else inner = await generateWAMessageContent({ conversation: text }, contentOptions);

      // ✅ NEW BAILEYS FIX: MUST include groupJid + messageContextInfo, else "update WhatsApp"
      try {
        const outer = generateWAMessageFromContent(from, {
          groupStatusMessageV2: {
            groupJid: from,
            message: inner.message,
            messageContextInfo: { groupMention: { groupJid: from } }
          }
        }, { userJid: sock.user?.id });

        await sock.relayMessage(from, outer.message, { messageId: outer.key.id });
        return await reply(`✅ ${toSC('posted to group status')}\n${toSC('type')}: ${content.type.toUpperCase()}${content.type === "audio" && isPtt ? " (VOICE NOTE)" : ""}\n${toSC('check group + tab')}`);
      } catch (err) {
        console.log('[GCSTATUS V2 FAILED]', err?.message);
        // ✅ FALLBACK: Post as normal group message so e MUST appear
        try {
          if (content.type === "image") await sock.sendMessage(from, { image: buffer, caption: text || "📡 Status" });
          else if (content.type === "video") await sock.sendMessage(from, { video: buffer, caption: text || "📡 Status", mimetype: 'video/mp4' });
          else if (content.type === "audio") await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mpeg', ptt: isPtt });
          else await sock.sendMessage(from, { text: text });
          return await reply(`✅ ${toSC('posted to group (normal post - status blocked by whatsapp)')}\n${toSC('type')}: ${content.type.toUpperCase()}\n${toSC('post go appear for group')}`);
        } catch (e2) { throw e2; }
      }
    } catch (err) {
      console.log('[GCSTATUS ERROR]', err);
      return await reply(`❌ ${toSC('gcstatus error')}\n${err.message}`);
    }
  }
};
