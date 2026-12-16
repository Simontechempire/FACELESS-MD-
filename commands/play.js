const { execFile } = require('child_process')
const fs = require('fs')
const path = require('path')

const run = (args) => new Promise((res) => execFile('yt-dlp', args, { maxBuffer: 1024*1024*500, timeout: 120000 }, (e, stdout, stderr) => res({ ok: !e, out: stdout, err: stderr || '' })))

function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}
function formatViews(n){
  if(!n && n!==0) return 'Unknown'
  if(n >= 1000000) return (n/1000000).toFixed(1).replace('.0','') + 'M'
  if(n >= 1000) return (n/1000).toFixed(1).replace('.0','') + 'K'
  return String(n)
}
function formatDate(d){
  if(!d) return 'Unknown'
  d = String(d)
  if(d.length === 8) return `${d.slice(6,8)}/${d.slice(4,6)}/${d.slice(0,4)}`
  // yt-dlp flat sometimes gives 2024-01-01
  if(d.includes('-')) { const p = d.split('-'); return `${p[2]}/${p[1]}/${p[0]}` }
  return d
}

module.exports = {
  name: "play",
  aliases: ["song"],
  desc: "Download song as audio",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    if (!args?.length) {
      return reply(`> ${toSC('Usage: .play song name')}`)
    }

    const tempDir = path.join(process.cwd(), 'temp')
    const file = path.join(tempDir, `play_${Date.now()}.mp3`)

    try {
      try { await sock.sendMessage(from, { react: { text: '🎧', key: m.key } }) } catch {}

      const query = args.join(' ')

      // YOUR OLD METHOD - ONLY ONE SEARCH, NO SECOND -J
      let sr = await run(['--flat-playlist', '-J', `ytsearch1:${query}`])
      if (!sr.ok) sr = await run(['--flat-playlist', '-J', '--force-ipv4', `ytsearch1:${query}`])

      let v = null
      try {
        const j = JSON.parse(sr.out)
        const e = (j.entries || [])[0]
        if (e) v = {
          title: e.title,
          url: e.url || e.webpage_url,
          author: e.uploader || e.channel || 'Unknown',
          duration: e.duration,
          thumbnail: e.thumbnails?.[e.thumbnails.length-1]?.url,
          views: e.view_count || e.viewCount,
          dropDay: formatDate(e.upload_date || e.release_date || e.uploadDate)
        }
      } catch {}
      if (!v) return // NO ERROR, NO LINK

      const mins = v.duration ? `${Math.floor(v.duration/60)}:${String(Math.floor(v.duration%60)).padStart(2,'0')}` : 'Unknown'

      // FIRST SEND - PICTURE + DURATION + DROP DAY + SINGER + VIEW
      const cap = `*╔═══ ${toSC('faceless x md')} 」═══❒*\n*║╭───────────────◆*\n*║│ ❍ ${toSC('audio downloader')}*\n*║╰───────────────◆*\n*╚════════════════❒*\n*╔══════════════════❒*\n*┣◆ ${toSC('title')}:* ${v.title}\n*┣◆ ${toSC('duration')}:* ${mins}\n*┣◆ ${toSC('drop day')}:* ${v.dropDay}\n*┣◆ ${toSC('singer')}:* ${v.author}\n*┣◆ ${toSC('view')}:* ${formatViews(v.views)}\n*╚══════════════════❒*\n> *◇ ${toSC('note')}: ${toSC('free download - no api key required ooh')}*\n> *◇ ${toSC('powered by faceless')}*`

      if (v.thumbnail) {
        try { await sock.sendMessage(from, { image: { url: v.thumbnail }, caption: cap }, { quoted: m }) } catch {}
      } else {
        try { await reply(cap) } catch {}
      }

      // YOUR OLD DOWNLOAD METHOD - SAME AS BEFORE
      await fs.promises.mkdir(tempDir, { recursive: true })
      let dr = await run(['-f', 'ba/b', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--force-ipv4', '-o', file, v.url])
      if (!fs.existsSync(file)) {
        dr = await run(['-f', 'bestaudio/best', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--no-check-certificates', '-o', file, v.url])
      }
      if (!fs.existsSync(file)) return // NO ERROR, NO LINK - SILENT

      const audio = await fs.promises.readFile(file)
      await sock.sendMessage(from, { audio, mimetype: 'audio/mpeg', fileName: 'FACELESS-X-MD.mp3' }, { quoted: m })

    } catch (error) {
      console.log('[PLAY ERROR]', error.message)
      return // SILENT - NO ERROR, NO LINK
    } finally {
      await fs.promises.unlink(file).catch(()=>{})
    }
  }
};
