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

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

module.exports = {
  name: 'globalstatus',
  aliases: ['poststatus', 'mystatus', 'global', 'broadcast', 'gstatus'],
  desc: 'Post status to all groups',
  category: 'Owner',
  ownerOnly: true,

  execute: async ({ sock, m, args, from, sender, isOwner, config, reply }) => {
    try {
      if (!isOwner) return await reply(`🔐 ${toSC('owner only')}`);

      // UPGRADE: Flags - --test, --delay 3000, --exclude <groupName>
      let testMode = false;
      let delayMs = 1500;
      let exclude = [];
      const cleanArgs = [];
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '--test') testMode = true;
        else if (args[i] === '--delay' && args[i+1]) { delayMs = parseInt(args[i+1]) || 1500; i++; }
        else if (args[i] === '--exclude' && args[i+1]) { exclude.push(args[i+1].toLowerCase()); i++; }
        else cleanArgs.push(args[i]);
      }

      // FIX: Quoted detection - loader has no m.quoted, use contextInfo
      const ctx = m.message?.extendedTextMessage?.contextInfo;
      const qMsg = ctx?.quotedMessage;
      const qText = qMsg?.conversation || qMsg?.extendedTextMessage?.text || qMsg?.imageMessage?.caption || qMsg?.videoMessage?.caption || "";

      const text = cleanArgs.join(' ') || qText || "";

      const hasOwnImage = !!m.message?.imageMessage;
      const hasOwnVideo = !!m.message?.videoMessage;
      const hasQuotedImage = !!qMsg?.imageMessage;
      const hasQuotedVideo = !!qMsg?.videoMessage;
      const isImage = hasOwnImage || hasQuotedImage;
      const isVideo = hasOwnVideo || hasQuotedVideo;

      if (!text && !isImage && !isVideo) {
        return await reply(
          `┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC('global status')}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n` +
          `┃ ${toSC('usage')}:\n` +
          `┃ ├╼⟡ .globalstatus hello everyone\n` +
          `┃ ├╼⟡ .globalstatus --test hello\n` +
          `┃ ├╼⟡ Send image + caption .globalstatus\n` +
          `┃ ├╼⟡ Reply to image + .globalstatus hello\n` +
          `┃ ├╼⟡ .globalstatus --delay 3000 hello\n` +
          `┃ ├╼⟡ .globalstatus --exclude family hello\n` +
          `┃ ├╼⟡ .globalstatus --test --exclude test hello\n` +
          `┗━━━━━━━━━━━━━━━━━❍`
        );
      }

      let buffer = null;
      if (isImage || isVideo) {
        if (typeof sock.waUploadToServer !== 'function') {
          throw new Error('Baileys media uploader is unavailable');
        }

        // FIX: Build target correctly for all 3 cases
        let target = null;
        if (hasOwnImage || hasOwnVideo) {
          target = m;
        } else if (qMsg) {
          target = {
            key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant },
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

      let innerMessage;
      if (isImage) {
        innerMessage = await generateWAMessageContent({ image: buffer, caption: text }, contentOptions);
      } else if (isVideo) {
        innerMessage = await generateWAMessageContent({ video: buffer, caption: text, mimetype: 'video/mp4' }, contentOptions);
      } else {
        innerMessage = await generateWAMessageContent({ text }, contentOptions);
      }

      const all = await sock.groupFetchAllParticipating();
      let groups = Object.values(all || {});

      // UPGRADE: Exclude filter
      if (exclude.length) {
        groups = groups.filter(g => !exclude.some(ex => (g.subject || "").toLowerCase().includes(ex)));
      }

      if (!groups.length) return await reply(`❌ ${toSC('no groups found')}`);

      if (testMode) groups = groups.slice(0, 1);

      await reply(`📡 ${toSC('posting to')} ${groups.length} ${toSC('groups...')}\n${toSC('type')}: ${isImage ? 'IMAGE' : isVideo ? 'VIDEO' : 'TEXT'}\n${toSC('delay')}: ${delayMs}ms`);

      let sent = 0;
      let failed = 0;
      const failedGroups = [];

      for (const g of groups) {
        try {
          const outer = generateWAMessageFromContent(g.id, {
            groupStatusMessageV2: { message: innerMessage }
          }, { userJid: sock.user?.id });

          await sock.relayMessage(g.id, outer.message, {
            messageId: outer.key.id,
            additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true', origin: 'group_status' } }]
          });

          sent++;
          console.log('[GROUP STATUS SENT]', g.subject || g.id);
          await new Promise(r => setTimeout(r, delayMs));
        } catch (err) {
          failed++;
          failedGroups.push(g.subject || g.id);
          console.log('[GROUP STATUS FAILED]', g.id, err?.message || err);
        }
      }

      const resultText = testMode ? 'test request sent to one group' : 'group status requests sent';
      return await reply(
        `┏━━━━━━━━━━━━━━━━━❍\n┃ 📡 ${toSC(resultText)}\n┃\n┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ ${toSC('groups')}: ${sent}/${groups.length}\n` +
        `┃ ${toSC('failed')}: ${failed}\n` +
        (failedGroups.length ? `┃ ${toSC('failed groups')}: ${failedGroups.slice(0,5).join(', ')}\n` : '') +
        `┃ ${toSC('check the group info status section to verify')}\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );

    } catch (err) {
      console.log('[GLOBAL STATUS ERROR]', err);
      return await reply(`❌ ${toSC('global status error')}\n${err.message}`);
    }
  }
};
