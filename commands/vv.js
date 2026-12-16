const { downloadContentFromMessage } = require('@whiskeysockets/baileys')

function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}

module.exports = {
  name: "vv",
  aliases: ["viewonce", "vo"],
  desc: "Open view once message",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    console.log('[VV] triggered, m keys:', Object.keys(m || {}))
    console.log('[VV] m.message keys:', Object.keys(m?.message || {}))

    try {
      // FIX: CHECK ALL POSSIBLE PLACES - handler fit store quoted for m.quoted, m.msg, contextInfo
      let ctx = m.message?.extendedTextMessage?.contextInfo || m?.quoted?.contextInfo || m?.contextInfo || null
      let quotedMsg = ctx?.quotedMessage || m?.quoted?.message || m?.quotedMessage || null

      // Some handlers put quoted inside m.quoted as full WAMessage
      if (m?.quoted && m.quoted.message && !quotedMsg) quotedMsg = m.quoted.message
      if (m?.quoted?.msg && !quotedMsg) quotedMsg = m.quoted.msg

      console.log('[VV] quoted found?', !!quotedMsg, quotedMsg ? Object.keys(quotedMsg) : null)

      if (!quotedMsg) {
        return reply(`> ${toSC('Reply to a view once message')}`)
      }

      let q = quotedMsg
      if (q.viewOnceMessage) q = q.viewOnceMessage.message
      if (q.viewOnceMessageV2) q = q.viewOnceMessageV2.message
      if (q.viewOnceMessageV2Extension) q = q.viewOnceMessageV2Extension.message
      // Direct viewOnce flag
      console.log('[VV] unwrapped keys:', Object.keys(q || {}))

      const isImage = !!q.imageMessage
      const isVideo = !!q.videoMessage
      const isAudio = !!q.audioMessage

      if (!isImage && !isVideo && !isAudio) {
        return reply(`> ${toSC('That is not a view once photo / video / audio')}`)
      }

      let mediaType = isImage ? 'image' : isVideo ? 'video' : 'audio'
      let mediaObj = q[mediaType + 'Message']

      // FIX: New Baileys needs full quotedMessage for download
      let buffer = null
      try {
        const stream = await downloadContentFromMessage(mediaObj, mediaType)
        buffer = Buffer.from([])
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk])
        console.log('[VV] downloaded size:', buffer.length)
      } catch (e) {
        console.log('[VV] downloadContent fail, trying sock.downloadMediaMessage', e.message)
        try {
          buffer = await sock.downloadMediaMessage({ key: { remoteJid: from, fromMe: false, id: ctx?.stanzaId || m?.quoted?.key?.id, participant: ctx?.participant || m?.quoted?.key?.participant }, message: quotedMsg })
        } catch (e2) { console.log('[VV] second method fail', e2.message) }
      }

      if (!buffer || buffer.length < 100) return

      if (isImage) await sock.sendMessage(from, { image: buffer, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m })
      else if (isVideo) await sock.sendMessage(from, { video: buffer, caption: `> ${toSC('view once opened ooh')}` }, { quoted: m })
      else if (isAudio) await sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: m })

      try { await sock.sendMessage(from, { react: { text: '👀', key: m.key } }) } catch {}

    } catch (e) {
      console.log('[VV ERROR]', e)
      return
    }
  }
};
