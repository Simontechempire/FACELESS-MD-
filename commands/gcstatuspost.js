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
// PAIRED OWNER = sock.user.id | MAIN OWNER = config.mainOwner + env MAIN_OWNER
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
  name: 'gcstatus',
  aliases: ['gcpost', 'gstatus', 'gctatus'],
  desc: 'Post status to this group only',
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

      // FIX: Group Admin + Paired Owner + Main Owner fit use am, not only isOwner flag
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

      const ctx = m.message?.extendedTextMessage?.contextInfo;
      const qMsg = ctx?.quotedMessage;
      const qText = qMsg?.conversation || qMsg?.extendedTextMessage?.text || qMsg?.imageMessage?.caption || qMsg?.videoMessage?.caption || "";
      const text = args.join(' ') || qText || "";

      const hasOwnImage = !!m.message?.imageMessage;
      const hasOwnVideo = !!m.message?.videoMessage;
      const hasQuotedImage = !!qMsg?.imageMessage;
      const hasQuotedVideo = !!qMsg?.videoMessage;
      const isImage = hasOwnImage || hasQuotedImage;
      const isVideo = hasOwnVideo || hasQuotedVideo;

      if (!text && !isImage && !isVideo) {
        return await reply(
          `┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('group status')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n` +
          `┃ ${toSC('usage')}:\n` +
          `┃ ├╼⟡ .gcstatus hello everyone\n` +
          `┃ ├╼⟡ .gcstatus https://link.com\n` +
          `┃ ├╼⟡ Send image + caption .gcstatus\n` +
          `┃ ├╼⟡ Reply to image + .gcstatus hello\n` +
          `┗━━━━━━━━━━━━━━━━━❍`
        );
      }

      let buffer = null;
      if (isImage || isVideo) {
        let target = null;
        if (hasOwnImage || hasOwnVideo) target = m;
        else if (qMsg) {
          target = {
            key: {
              remoteJid: from,
              id: ctx.stanzaId,
              participant: ctx.participant,
              participantAlt: ctx.participantAlt,
              fromMe: false
            },
            message: qMsg
          };
        }
        if (!target) throw new Error('Could not locate the media message');
        await reply(`⏳ ${toSC('downloading media...')}`);
        buffer = await downloadMediaMessage(target, 'buffer', {}, {
          logger: sock.logger || { level: "silent" },
          reuploadRequest: sock.updateMediaMessage
        });
        buffer = Buffer.from(buffer);
        if (!buffer.length) throw new Error('Empty media download');
      }

      const contentOptions = {
        upload: sock.waUploadToServer,
        logger: sock.logger || console,
        getUrlInfo: async () => undefined
      };
      let inner;
      if (isImage) inner = await generateWAMessageContent({ image: buffer, caption: text }, contentOptions);
      else if (isVideo) inner = await generateWAMessageContent({ video: buffer, caption: text, mimetype: 'video/mp4' }, contentOptions);
      else inner = await generateWAMessageContent({ conversation: text }, contentOptions);

      const outer = generateWAMessageFromContent(from, {
        groupStatusMessageV2: { message: inner.message }
      }, { userJid: sock.user?.id });

      await sock.relayMessage(from, outer.message, {
        messageId: outer.key.id,
        additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true', origin: 'group_status' } }]
      });
      return await reply(`✅ ${toSC('posted to group status')}\n${toSC('check group + tab')}`);
    } catch (err) {
      console.log('[GCSTATUS ERROR]', err);
      return await reply(`❌ ${toSC('gcstatus error')}\n${err.message}`);
    }
  }
};
