// Commands/vv.js - View Once Opener - NEW Baileys + OWNER ONLY
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

function toSC(s) {
  const mp = { a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ғ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ' };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function isOwnerCheck(sock, m, sender, isOwner) {
  if (isOwner) return true;
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = [digits(sender), digits(m?.sender), digits(m?.key?.participant)];
  const botIds = [digits(sock?.user?.id), digits(sock?.user?.lid)].filter(Boolean);
  if (ids.some(id => botIds.includes(id))) return true;
  // Main owner from env
  const main = [process.env.MAIN_OWNER, process.env.OWNER_NUMBER].map(digits).filter(Boolean);
  if (ids.some(id => main.includes(id))) return true;
  return false;
}

// ─── NEW BAILEYS: Unwrap all layers ───
function unwrap(msg) {
  let q = msg;
  // Ephemeral -> ViewOnce -> Real
  for (let i = 0; i < 5; i++) {
    if (!q) break;
    if (q.ephemeralMessage) q = q.ephemeralMessage.message;
    else if (q.viewOnceMessage) q = q.viewOnceMessage.message;
    else if (q.viewOnceMessageV2) q = q.viewOnceMessageV2.message;
    else if (q.viewOnceMessageV2Extension) q = q.viewOnceMessageV2Extension.message;
    else if (q.documentWithCaptionMessage) q = q.documentWithCaptionMessage.message;
    else break;
  }
  return q;
}

module.exports = {
  name: "vv",
  aliases: ["viewonce", "vo"],
  desc: "Open view once message - Owner Only",
  category: "Download",
  ownerOnly: true, // ─── FIX: Owner Only ───
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner, config;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply, isOwner, config } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; isOwner = ctx.isOwner; config = ctx.config; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    // ─── OWNER ONLY CHECK - Inside file, loader alone not enough ───
    if (!isOwnerCheck(sock, m, sender, isOwner)) {
      return reply(`> ${toSC('Owner only')}`);
    }

    try {
      // ─── GET QUOTED - Check ALL places (new Baileys handlers differ) ───
      let ctxInfo = null;
      let quotedMsg = null;
      let quotedKey = null;

      // 1. Extended text contextInfo
      ctxInfo = m.message?.extendedTextMessage?.contextInfo
        || m.message?.imageMessage?.contextInfo
        || m.message?.videoMessage?.contextInfo
        || m.message?.stickerMessage?.contextInfo
        || null;

      if (ctxInfo?.quotedMessage) {
        quotedMsg = ctxInfo.quotedMessage;
        quotedKey = { remoteJid: from, id: ctxInfo.stanzaId, fromMe: false, participant: ctxInfo.participant };
      }
      // 2. Handler stored m.quoted
      if (!quotedMsg && m?.quoted) {
        quotedMsg = m.quoted.message || m.quoted.msg || m.quoted;
        quotedKey = m.quoted.key || quotedKey;
      }
      // 3. Handler stored m.quotedMessage
      if (!quotedMsg && m?.quotedMessage) quotedMsg = m.quotedMessage;
      // 4. Handler stored contextInfo on m
      if (!quotedMsg && m?.contextInfo?.quotedMessage) {
        quotedMsg = m.contextInfo.quotedMessage;
        quotedKey = { remoteJid: from, id: m.contextInfo.stanzaId, participant: m.contextInfo.participant };
      }

      if (!quotedMsg) {
        return reply(`> ${toSC('Reply to a view once message')}`);
      }

      // ─── UNWRAP: ephemeral + viewOnce + viewOnceV2 ───
      const q = unwrap(quotedMsg);
      console.log('[VV] unwrapped keys:', Object.keys(q || {}));

      const isImage = !!q.imageMessage;
      const isVideo = !!q.videoMessage;
      const isAudio = !!q.audioMessage;

      if (!isImage && !isVideo && !isAudio) {
        return reply(`> ${toSC('That is not a view once photo / video / audio')}`);
      }

      const mediaType = isImage ? 'image' : isVideo ? 'video' : 'audio';
      const mediaObj = q[mediaType + 'Message'];

      // ─── NEW BAILEYS DOWNLOAD: Method 1 - downloadContentFromMessage ───
      let buffer = null;
      try {
        const stream = await downloadContentFromMessage(mediaObj, mediaType);
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        buffer = Buffer.concat(chunks);
        console.log('[VV] Method 1 size:', buffer.length);
      } catch (e) {
        console.log('[VV] Method 1 fail:', e.message);
      }

      // ─── Method 2 - sock.downloadMediaMessage with FULL quoted message ───
      if (!buffer || buffer.length < 100) {
        try {
          // New Baileys needs the FULL original quoted message, not unwrapped
          const fullQuoted = {
            key: quotedKey || { remoteJid: from, id: ctxInfo?.stanzaId || m?.quoted?.key?.id, participant: ctxInfo?.participant },
            message: quotedMsg
          };
          buffer = await sock.downloadMediaMessage(fullQuoted);
          console.log('[VV] Method 2 size:', buffer?.length);
        } catch (e2) { console.log('[VV] Method 2 fail:', e2.message); }
      }

      // ─── Method 3 - Try with unwrapped message ───
      if (!buffer || buffer.length < 100) {
        try {
          buffer = await sock.downloadMediaMessage({ key: quotedKey, message: { [mediaType + 'Message']: mediaObj } });
          console.log('[VV] Method 3 size:', buffer?.length);
        } catch (e3) { console.log('[VV] Method 3 fail:', e3.message); }
      }

      if (!buffer || buffer.length < 100) {
        return reply(`> ${toSC('Failed to download view once. Try again or resend')}`);
      }

      if (isImage) await sock.sendMessage(from, { image: buffer, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m });
      else if (isVideo) await sock.sendMessage(from, { video: buffer, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m });
      else if (isAudio) await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: m });

      try { await sock.sendMessage(from, { react: { text: '👀', key: m.key } }); } catch {}

    } catch (e) {
      console.log('[VV ERROR]', e);
      return reply(`> ${toSC('Failed to open view once')}`);
    }
  }
};
