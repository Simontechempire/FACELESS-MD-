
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
  name: 'kickall',
  aliases: ['removeall', 'nuke'],
  desc: 'Remove all group members except protected admins and bot',
  category: 'Owner',
  ownerOnly: true,

  execute: async ({ sock, m, from, isOwner, reply }) => {
    try {
      if (!isOwner)
        return await reply(`🔐 ${toSC('owner only')}`);

      if (!from.endsWith('@g.us'))
        return await reply(`❌ ${toSC('use in group')}`);

      const metadata = await sock.groupMetadata(from);
      const botJid = sock.user.id.split(':')[0] + '@s.whatsapp.net';

      const botIsAdmin = metadata.participants.some(
        p => p.id === botJid && ['admin', 'superadmin'].includes(p.admin)
      );

      if (!botIsAdmin)
        return await reply(`❌ ${toSC('bot must be group admin')}`);

      const botNumber = botJid.split('@')[0];
      const ownerNumber = m.key.participant?.split('@')[0];

      const targets = metadata.participants
        .filter(p =>
          p.id !== botJid &&
          p.id.split('@')[0] !== ownerNumber &&
          !['admin', 'superadmin'].includes(p.admin)
        )
        .map(p => p.id);

      if (!targets.length)
        return await reply(`ℹ️ ${toSC('no eligible members found')}`);

      await reply(
        `⚠️ ${toSC('kickall confirmation')}\n\n` +
        `👥 ${toSC('eligible members')}: ${targets.length}\n` +
        `🛡️ ${toSC('admins and bot protected')}\n\n` +
        `${toSC('to proceed, type')} .kickall confirm`
      );

      // Require explicit confirmation in a separate command.
      sock._kickallPending ??= new Map();
      sock._kickallPending.set(from, {
        targets,
        ownerNumber
      });

    } catch (err) {
      console.error('[KICKALL ERROR]', err);
      await reply(`❌ ${toSC('kickall error')}\n${err.message}`);
    }
  }
};
        
