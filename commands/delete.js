function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}

module.exports = {
  name: 'delete',
  aliases: ['del', 'd'],
  async execute(sock, from, msg, args) {
    try {
      const ctx = msg.message?.extendedTextMessage?.contextInfo || msg.message?.imageMessage?.contextInfo || msg.message?.videoMessage?.contextInfo || msg.message?.audioMessage?.contextInfo || null

      // MUST REPLY TO A MESSAGE TO DELETE IT
      if (!ctx?.stanzaId) {
        return sock.sendMessage(from, { text: `> ${toSC('Reply to a message to delete it')}\n> ${toSC('Example: reply .delete')}` }, { quoted: msg })
      }

      const keyToDelete = {
        remoteJid: from,
        fromMe: ctx.participant ? false : true,
        id: ctx.stanzaId,
        participant: ctx.participant || undefined
      }

      // DELETE FOR EVERYONE
      await sock.sendMessage(from, { delete: keyToDelete })

      try { await sock.sendMessage(from, { react: { text: '🗑️', key: msg.key } }) } catch {}

    } catch (error) {
      console.error('[DELETE ERROR]', error.message)
      return // SILENT - NO ERROR, NO LINK
    }
  }
        }
