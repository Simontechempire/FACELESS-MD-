const { execFile } = require('child_process')
const fs = require('fs')
const path = require('path')

const run = (args) => new Promise((res) => execFile('yt-dlp', args, { maxBuffer: 1024*1024*500, timeout: 180000 }, (e, stdout, stderr) => res({ ok: !e, out: stdout, err: stderr || '' })))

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
  // yt-dlp gives YYYYMMDD
  if(d.length === 8) return `${d.slice(6,8)}/${d.slice(4,6)}/${d.slice(0,4)}`
  return d
}

module.exports = {
  name: 'play',
  aliases: ['song'],
  async execute(sock, from, msg, args) {
    if (!args?.length) {
      return sock.sendMessage(from, { text: `> ${toSC('Usage: .play song name')}` }, { quoted: msg })
    }

    const tempDir = path.join(process.cwd(), 'temp')
    await fs.promises.mkdir(tempDir, { recursive: true })
    const file = path.join(tempDir, `play_${Date.now()}.mp3`)

    try {
      try { await sock.sendMessage(from, { react: { text: '🎧', key: msg.key } }) } catch {}

      const query = args.join(' ')

      // 1. SEARCH - GET VIDEO URL ONLY
      let sr = await run(['--flat-playlist', '-J', `ytsearch1:${query}`])
      if (!sr.ok) sr = await run(['--flat-playlist', '-J', '--force-ipv4', `ytsearch1:${query}`])

      let videoUrl = null
      try {
        const j = JSON.parse(sr.out)
        const e = (j.entries || [])[0]
        if (e) videoUrl = e.webpage_url || (e.id ? `https://www.youtube.com/watch?v=${e.id}` : e.url)
      } catch {}

      if (!videoUrl) return // NO ERROR, NO LINK

      // 2. GET FULL DETAILS - FOR PICTURE / DURATION / DROP DAY / SINGER / VIEW
      let v = null
      let dr2 = await run(['-J', '--no-download', '--skip-download', '--no-warnings', '--force-ipv4', videoUrl])
      try {
        const j = JSON.parse(dr2.out)
        v = {
          title: j.title,
          url: videoUrl,
          author: j.uploader || j.channel || 'Unknown',
          duration: j.duration,
          thumbnail: j.thumbnail || j.thumbnails?.[j.thumbnails.length-1]?.url,
          views: j.view_count,
          dropDay: formatDate(j.upload_date)
        }
      } catch {}

      // FALLBACK IF FULL DETAILS FAIL - USE SEARCH DATA
      if (!v) {
        v = { title: query, url: videoUrl, author: 'Unknown', duration: null, thumbnail: null, views: null, dropDay: 'Unknown' }
      }

      const mins = v.duration ? `${Math.floor(v.duration/60)}:${String(Math.floor(v.duration%60)).padStart(2,'0')}` : 'Unknown'

      // 3. FIRST SEND - PICTURE + INFO BEFORE DOWNLOADING AUDIO
      const cap = `*╔═══ ${toSC('faceless x md')} 」═══❒*\n*║╭───────────────◆*\n*║│ ❍ ${toSC('audio downloader')}*\n*║╰───────────────◆*\n*╚════════════════❒*\n*╔══════════════════❒*\n*┣◆ ${toSC('title')}:* ${v.title}\n*┣◆ ${toSC('duration')}:* ${mins}\n*┣◆ ${toSC('drop day')}:* ${v.dropDay}\n*┣◆ ${toSC('singer')}:* ${v.author}\n*┣◆ ${toSC('view')}:* ${formatViews(v.views)}\n*╚══════════════════❒*\n> *◇ ${toSC('note')}: ${toSC('free download - no api key required ooh')}*\n> *◇ ${toSC('powered by faceless')}*`

      if (v.thumbnail) {
        try { await sock.sendMessage(from, { image: { url: v.thumbnail }, caption: cap }, { quoted: msg }) } catch {}
      } else {
        try { await sock.sendMessage(from, { text: cap }, { quoted: msg }) } catch {}
      }

      // 4. NOW DOWNLOAD AUDIO - ONLY FULL AUDIO, NO ERROR, NO LINK
      const tries = [
        ['-f', 'ba/b', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--force-ipv4', '--no-warnings', '-o', file, v.url],
        ['-f', 'bestaudio/best', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--no-check-certificates', '--no-warnings', '-o', file, v.url],
        ['-f', 'ba[ext=m4a]/ba', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--force-ipv4', '--no-warnings', '--impersonate', 'chrome', '-o', file, v.url],
        ['-f', 'bestaudio', '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--no-playlist', '--no-warnings', '-o', file, v.url]
      ]

      let success = false
      for (const t of tries) {
        await fs.promises.unlink(file).catch(()=>{})
        await run(t)
        if (fs.existsSync(file)) {
          const stat = await fs.promises.stat(file).catch(()=>null)
          if (stat && stat.size > 1000 && stat.size < 95 * 1024 * 1024) { success = true; break }
        }
      }

      if (!success) return // SILENT - NO ERROR, NO LINK

      const audio = await fs.promises.readFile(file)
      await sock.sendMessage(from, { audio, mimetype: 'audio/mpeg', fileName: 'FACELESS-X-MD.mp3' }, { quoted: msg })

    } catch (error) {
      console.error('[PLAY ERROR]', error.message)
      return // SILENT
    } finally {
      await fs.promises.unlink(file).catch(()=>{})
    }
  }
            }
