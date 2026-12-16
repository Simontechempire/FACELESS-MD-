function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}

module.exports = {
  name: "delete",
  aliases: ["del", "d"],
  desc: "Delete replied message",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    try {
      const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || m.message?.audioMessage?.contextInfo || m.message?.stickerMessage?.contextInfo || m.message?.documentMessage?.contextInfo || null

      if (!ctx?.stanzaId) {
        return reply(`> ${toSC('Reply to a message to delete it')}`)
      }

      await sock.sendMessage(from, {
        delete: {
          remoteJid: from,
          fromMe: ctx.participant ? false : true,
          id: ctx.stanzaId,
          participant: ctx.participant
        }
      })

      try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}

    } catch (e) {
      console.log("[DELETE ERROR]", e.message)
      return // SILENT
    }
  }
};
