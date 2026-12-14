const { downloadMediaMessage, generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");

function toSC(s) {
  const mp = {
    a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',
    h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',
    o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',
    v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
  };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}

module.exports = {
  name: 'gcstatus',
  aliases: ['gcpost', 'gstatus', 'gctatus'],
  desc: 'Post status to this group only',
  category: 'Owner',
  ownerOnly: true,

  execute: async ({ sock, m, args, from, sender, isOwner, config, reply }) => {
    try {
      if (!isOwner) return await reply(`🔐 ${toSC('owner only')}`);
      if (!from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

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
        if (hasOwnImage || hasOwnVideo) {
          target = m;
        } else if (qMsg) {
          // FIX: Full key - fromMe + participant needed for download
          target = {
            key: {
              remoteJid: from,
              id: ctx.stanzaId,
              participant: ctx.participant,
              fromMe: ctx.participant === sock.user?.id
            },
            message: qMsg
          };
        }
        if (!target) throw new Error('Could not locate the media message');

        await reply(`⏳ ${toSC('downloading media...')}`);
        buffer = await downloadMediaMessage(target, 'buffer', {}, {
          logger: sock.logger,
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
      if (isImage) {
        inner = await generateWAMessageContent({ image: buffer, caption: text }, contentOptions);
      } else if (isVideo) {
        inner = await generateWAMessageContent({ video: buffer, caption: text, mimetype: 'video/mp4' }, contentOptions);
      } else {
        // FIX: Text status must be { conversation } not { text }
        inner = await generateWAMessageContent({ conversation: text }, contentOptions);
      }

      // FIX: Use inner.message, not inner itself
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
