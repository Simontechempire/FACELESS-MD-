// .video / .play video - VIDEO DOWNLOADER V2 - NO INSTALL - FREE
// .video <song> | .video <yt link> | .video doc <song> | .video 360 / 720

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
function formatTime(s){
  if(!s) return 'Unknown'
  s = parseInt(s); return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`
}
async function fetchJSON(url, timeout = 20000){
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: ctrl.signal }); return await r.json() }
  finally { clearTimeout(t) }
}
async function fetchText(url, timeout = 15000){
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try { const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: ctrl.signal }); return await r.text() }
  finally { clearTimeout(t) }
}

module.exports = {
  name: "video",
  aliases: ["playvideo", "ytvideo", "mp4", "playvid"],
  desc: "Download video V2 - No install",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply, command;
    if (a && a.sock) { ({ sock, m, args = [], from, reply, command } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; command = ctx.command || 'video'; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    // ─── MODE: .video doc / .video 360 / 720 ───
    let mode = 'video' // video | doc
    let quality = '720' // default
    if (args[0]?.toLowerCase() === 'doc') { mode = 'doc'; args.shift() }
    if (['360','480','720','1080'].includes(args[0])) { quality = args[0]; args.shift() }
    if (args[0]?.toLowerCase() === 'doc') { mode = 'doc'; args.shift() }

    if (!args?.length) return reply(`> ${toSC('Usage: .video song name')}\n\n> ${toSC('Examples:')}\n.video Asake Why Love\n.video https://youtu.be/xxxx\n.video doc Asake Why Love\n.video 360 Asake Why Love`)

    const input = args.join(' ')
    try {
      try { await sock.sendMessage(from, { react: { text: '🎬', key: m.key } }) } catch {}

      // ─── 1. GET VIDEO ID - Link OR Search ───
      let videoId = null
      const linkMatch = input.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/)
      if (linkMatch) videoId = linkMatch[1]
      else {
        await reply(`> ${toSC('searching')}... 🎬 ${input}`)
        try {
          const html = await fetchText(`https://www.youtube.com/results?search_query=${encodeURIComponent(input)}`)
          const mm = html.match(/\/watch\?v=([a-zA-Z0-9_-]{11})/)
          if (mm) videoId = mm[1]
        } catch {}
        if (!videoId) {
          try { const j = await fetchJSON(`https://inv.nadeko.net/api/v1/search?q=${encodeURIComponent(input)}&type=video`); if (j?.[0]?.videoId) videoId = j[0].videoId } catch {}
        }
        if (!videoId) {
          try { const j = await fetchJSON(`https://yt.lemnoslife.com/api/v1/search?q=${encodeURIComponent(input)}&type=video`); if (j?.[0]?.videoId) videoId = j[0].videoId } catch {}
        }
      }
      if (!videoId) return reply(`❌ Not found: ${input}`)
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`

      // ─── 2. INFO ───
      let title = input, author = 'Unknown', thumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`, duration = null, views = null, date = 'Unknown'
      try { const o = await fetchJSON(`https://www.youtube.com/oembed?url=${videoUrl}&format=json`); title = o.title || title; author = o.author_name || author } catch {}
      try { const j = await fetchJSON(`https://inv.nadeko.net/api/v1/videos/${videoId}`); if (j?.lengthSeconds) duration = j.lengthSeconds; if (j?.viewCount) views = j.viewCount; if (j?.publishedText) date = j.publishedText } catch {}

      const cap = `*╔═══ ${toSC('faceless x md')} 」═══❒*\n*║╭───────────────◆*\n*║│ ❍ ${toSC('video downloader')}*\n*║╰───────────────◆*\n*╚════════════════❒*\n*╔══════════════════❒*\n*┣◆ ${toSC('title')}:* ${title}\n*┣◆ ${toSC('duration')}:* ${formatTime(duration)}\n*┣◆ ${toSC('drop day')}:* ${date}\n*┣◆ ${toSC('singer')}:* ${author}\n*┣◆ ${toSC('view')}:* ${formatViews(views)}\n*┣◆ ${toSC('quality')}:* ${quality}p\n*╚══════════════════❒*\n> *◇ ${toSC('note')}: ${toSC('free download - no api key required ooh')}*\n> *◇ ${toSC('powered by faceless')}*`
      try { await sock.sendMessage(from, { image: { url: thumb }, caption: cap }, { quoted: m }) } catch { await reply(cap) }

      await reply(`> ${toSC('downloading video')}... ⏳ ${quality}p`)

      // ─── 3. DOWNLOAD - 6 FREE APIs - Auto Fallback ───
      const apis = [
        `https://api.davidcyriltech.my.id/download/ytmp4?url=${encodeURIComponent(videoUrl)}`,
        `https://api.ryzendesu.vip/api/downloader/ytmp4?url=${encodeURIComponent(videoUrl)}`,
        `https://api.nekolabs.my.id/downloader/youtube?url=${encodeURIComponent(videoUrl)}`,
        `https://api.vreden.my.id/api/ytmp4?url=${encodeURIComponent(videoUrl)}`,
        `https://api.siputzx.my.id/api/d/ytmp4?url=${encodeURIComponent(videoUrl)}`,
        `https://api.agatz.xyz/api/ytmp4?url=${encodeURIComponent(videoUrl)}`
      ]

      let videoDL = null
      for (const api of apis) {
        try {
          const j = await fetchJSON(api, 25000)
          const found = j?.result?.download || j?.result?.url || j?.result?.link || j?.result?.video || j?.download || j?.url || j?.data?.download || j?.data?.url || null
          if (found && found.startsWith('http')) { videoDL = found; console.log('[VIDEO OK]', api); break }
          console.log('[VIDEO API NO URL]', api, JSON.stringify(j).slice(0, 200))
        } catch (e) { console.log('[VIDEO API FAIL]', api.slice(0, 60), e.message); continue }
      }

      if (!videoDL) return reply(`❌ Video download failed: ${title}\n\nAll 6 APIs down. Try:\n.video 360 ${input}\nOr try .play for audio only.`)

      // ─── 4. SEND - By Mode ───
      const cleanTitle = title.replace(/[^\w\s-]/g, '').slice(0, 50) || 'FACELESS-X-MD'
      if (mode === 'doc') {
        await sock.sendMessage(from, { document: { url: videoDL }, mimetype: 'video/mp4', fileName: `${cleanTitle}.mp4`, caption: cap }, { quoted: m })
      } else {
        await sock.sendMessage(from, { video: { url: videoDL }, mimetype: 'video/mp4', fileName: `${cleanTitle}.mp4`, caption: cap }, { quoted: m })
      }
      try { await sock.sendMessage(from, { react: { text: '✅', key: m.key } }) } catch {}
      console.log(`[VIDEO DONE] ${title} | Quality: ${quality}p`)

    } catch (e) {
      console.log('[VIDEO ERROR]', e.message)
      await reply(`❌ Video error: ${e.message}`).catch(()=>{})
    }
  }
};
