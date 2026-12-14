function toSC(s) {
  const mp = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}

// Real storage - survives across commands
if (!globalThis._statusMode) globalThis._statusMode = new Map();

function ensureListener(sock) {
  if (sock._statusModeListener) return;
  sock._statusModeListener = true;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages || []) {
      try {
        const content = msg.message?.groupStatusMentionMessage || msg.message?.statusMentionMessage;
        if (!content) continue;

        const groupJid = content.groupJid || msg.key.remoteJid;
        if (!groupJid?.endsWith('@g.us')) continue;

        const mode = globalThis._statusMode.get(groupJid);
        if (!mode || mode === 'off') continue;

        const offender = msg.key.participant;
        if (!offender) continue;

        // Don't act on bot itself
        const botJid = sock.user?.id?.split(':')[0] + '@s.whatsapp.net';
        if (offender === botJid) continue;

        // DELETE - all modes delete
        try {
          await sock.sendMessage(groupJid, {
            delete: { remoteJid: groupJid, fromMe: false, id: msg.key.id, participant: offender }
          });
        } catch {}

        if (mode === 'warn') {
          await sock.sendMessage(groupJid, {
            text: `⚠️ @${offender.split('@')[0]} ${toSC('do not mention this group in your status')}`,
            mentions: [offender]
          });
        }

        if (mode === 'kick') {
          try {
            await sock.groupParticipantsUpdate(groupJid, [offender], 'remove');
          } catch {}
        }
        // mode === 'delete' = delete only, nothing else
      } catch {}
    }
  });
}

module.exports = {
  name: 'statusmode',
  aliases: ['mentionmode', 'setstatusmode'],
  desc: 'Set group mention in status mode',
  category: 'Group',
  ownerOnly: true,

  execute: async ({ sock, m, args, from, isOwner, reply }) => {
    if (!isOwner) return await reply(`🔐 ${toSC('owner only')}`);
    if (!from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

    ensureListener(sock);

    const mode = (args[0] || '').toLowerCase();
    const current = globalThis._statusMode.get(from) || 'off';

    if (!mode) {
      return await reply(
        `⚙️ ${toSC('status mention mode')}: ${current}\n\n` +
        `.statusmode warn - ${toSC('warn + delete')}\n` +
        `.statusmode kick - ${toSC('kick + delete')}\n` +
        `.statusmode delete - ${toSC('delete only')}\n` +
        `.statusmode off`
      );
    }

    if (!['warn', 'kick', 'delete', 'off'].includes(mode)) {
      return await reply(`❌ ${toSC('invalid mode')}: warn / kick / delete / off`);
    }

    if (mode === 'off') {
      globalThis._statusMode.delete(from);
      return await reply(`✅ ${toSC('status mode off')}`);
    }

    globalThis._statusMode.set(from, mode);
    return await reply(`✅ ${toSC('status mode set to')}: ${mode}`);
  }
};
