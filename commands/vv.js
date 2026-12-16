const { downloadContentFromMessage } = require('@whiskeysockets/baileys')

function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}

module.exports = {
  name: "vv",
  aliases: ["viewonce", "vo", "view"],
  desc: "Open view once message",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    try {
      const ctx = m.message?.extendedTextMessage?.contextInfo || null
      if (!ctx?.quotedMessage) {
        return reply(`> ${toSC('Reply to a view once message')}\n> ${toSC('Example: reply .vv')}`)
      }

      let q = ctx.quotedMessage
      if (q.viewOnceMessage) q = q.viewOnceMessage.message
      if (q.viewOnceMessageV2) q = q.viewOnceMessageV2.message
      if (q.viewOnceMessageV2Extension) q = q.viewOnceMessageV2Extension.message

      const isImage = !!q.imageMessage
      const isVideo = !!q.videoMessage
      const isAudio = !!q.audioMessage

      if (!isImage && !isVideo && !isAudio) {
        return reply(`> ${toSC('That is not a view once photo / video / audio')}`)
      }

      let mediaType = isImage ? 'image' : isVideo ? 'video' : 'audio'
      let stream = null

      try {
        stream = await downloadContentFromMessage(q[mediaType + 'Message'], mediaType)
      } catch (e) {
        console.log('[VV DOWNLOAD FALLBACK]', e.message)
        try {
          const buf = await sock.downloadMediaMessage({ key: { remoteJid: from, fromMe: false, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage })
          if (buf) {
            if (isImage) return sock.sendMessage(from, { image: buf, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m })
            if (isVideo) return sock.sendMessage(from, { video: buf, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m })
            if (isAudio) return sock.sendMessage(from, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: m })
          }
        } catch {}
      }

      if (!stream) return

      let buffer = Buffer.from([])
      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk])
      }

      if (isImage) {
        await sock.sendMessage(from, { image: buffer, caption: `> ${toSC('view once opened ooh')}\n> *◇ ${toSC('powered by faceless')}*` }, { quoted: m })
      } else if (isVideo) {
        await sock.sendMessage(from, { video: buffer, caption: `> ${toSC('view once opened ooh')}\n> *◇ ${toSC('powered by faceless')}*` }, { quoted: m })
      } else if (isAudio) {
        await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: m })
      }

      try { await sock.sendMessage(from, { react: { text: '👀', key: m.key } }) } catch {}

    } catch (e) {
      console.log('[VV ERROR]', e.message)
      return
    }
  }
};
