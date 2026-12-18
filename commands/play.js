// .video / .play video - VIDEO DOWNLOADER V3 - NO API LIST, NO INSTALL, FREE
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
async function fetchBuffer(url, timeout = 90000){
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeout)
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36' }, signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const ab = await r.arrayBuffer();
    return Buffer.from(ab);
  } finally { clearTimeout(t) }
}

// ✅ FREE Invidious hosts - try 3, one go work
const HOSTS = ["https://inv.nadeko.net", "https://invidious.0011.lt", "https://inv.us.projectsegfau.lt"];
async function invSearch(q){
  for (const h of HOSTS) {
    try { const j = await fetchJSON(`${h}/api/v1/search?q=${encodeURIComponent(q)}&type=video`); if (j?.[0]?.videoId) return j[0]; } catch {}
  }
  return null;
}
async function invVideo(id){
  for (const h of HOSTS) {
    try { const j = await fetchJSON(`${h}/api/v1/videos/${id}`); if (j && (j.formatStreams?.length || j.adaptiveFormats?.length)) return j; } catch {}
  }
  return null;
}
// ✅ Pick COMBINED mp4 (video+audio) - na wetin WhatsApp fit play, not adaptive video-only
function pickMp4(info, quality){
  const wanted = parseInt(quality) || 720;
  const streams = (info.formatStreams || []).filter(f => f.mimeType?.includes("mp4") && f.url);
  if (!streams.length) return null;
  // Exact quality first, then closest below, then closest above
  streams.sort((a,b) => {
    const qa = parseInt(String(a.qualityLabel||"").replace(/\D/g,"")) || 0;
    const qb = parseInt(String(b.qualityLabel||"").replace(/\D/g,"")) || 0;
    const da = Math.abs(qa - wanted), db = Math.abs(qb - wanted);
    return da - db;
  });
  return streams[0];
}

module.exports = {
  name: "video",
  aliases: ["playvideo", "ytvideo", "mp4", "playvid"],
  desc: "Download video V3 - No install, Free Invidious",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply, command;
    if (a && a.sock) { ({ sock, m, args = [], from, reply, command } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; command = ctx.command || 'video'; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    let mode = 'video';
    let quality = '720';
    if (args[0]?.toLowerCase() === 'doc') { mode = 'doc'; args.shift() }
    if (['360','480','720','1080'].includes(args[0])) { quality = args[0]; args.shift() }
    if (args[0]?.toLowerCase() === 'doc') { mode = 'doc'; args.shift() }

    if (!args?.length) return reply(`> ${toSC('Usage: .video song name')}\n\n> ${toSC('Examples:')}\n.video Asake Why Love\n.video https://youtu.be/xxxx\n.video doc Asake Why Love\n.video 360 Asake Why Love`)

    const input = args.join(' ')
    try {
      try { await sock.sendMessage(from, { react: { text: '🎬', key: m.key } }) } catch {}

      // ─── 1. GET VIDEO ID - Link OR Search (Invidious only, no YouTube HTML) ───
      let videoId = null;
      const linkMatch = input.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/)
      if (linkMatch) videoId = linkMatch[1];
      else {
        await reply(`> ${toSC('searching')}... 🎬 ${input}`)
        const found = await invSearch(input);
        if (found?.videoId) videoId = found.videoId;
      }
      if (!videoId) return reply(`❌ Not found: ${input}`)
      const videoUrl = `https://www.youtube.com/watch?v=${videoId}`

      // ─── 2. INFO + FORMATS (1 call, get everything) ───
      const info = await invVideo(videoId);
      if (!info) return reply(`❌ Video info failed. Invidious busy, try again in 10s.`);
      const title = info.title || input;
      const author = info.author || 'Unknown';
      const thumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const duration = info.lengthSeconds;
      const views = info.viewCount;
      const date = info.publishedText || 'Unknown';

      const cap = `*╔═══ ${toSC('faceless x md')} 」═══❒*\n*║╭───────────────◆*\n*║│ ❍ ${toSC('video downloader')}*\n*║╰───────────────◆*\n*╚════════════════❒*\n*╔══════════════════❒*\n*┣◆ ${toSC('title')}:* ${title}\n*┣◆ ${toSC('duration')}:* ${formatTime(duration)}\n*┣◆ ${toSC('drop day')}:* ${date}\n*┣◆ ${toSC('singer')}:* ${author}\n*┣◆ ${toSC('view')}:* ${formatViews(views)}\n*┣◆ ${toSC('quality')}:* ${quality}p\n*╚══════════════════❒*\n> *◇ ${toSC('note')}: ${toSC('free download - no api key required ooh')}*\n> *◇ ${toSC('powered by faceless')}*`
      try { await sock.sendMessage(from, { image: { url: thumb }, caption: cap }, { quoted: m }) } catch { await reply(cap) }

      await reply(`> ${toSC('downloading video')}... ⏳ ${quality}p`)

      // ─── 3. DOWNLOAD - Direct Invidious mp4, as Buffer ───
      const chosen = pickMp4(info, quality);
      if (!chosen?.url) return reply(`❌ No mp4 format for this video.\nTry .video 360 ${input}`);

      let buf = null;
      try { buf = await fetchBuffer(chosen.url); } catch (e) { return reply(`❌ Download failed: ${e.message}\nTry .video 360 ${input}`); }
      if (!buf || buf.length < 1000) return reply(`❌ Downloaded file empty. Try again.`);
      if (buf.length > 90 * 1024 * 1024) return reply(`❌ File too big for WhatsApp (>90MB).\nTry .video 360 ${input} for smaller file.`);

      // ─── 4. SEND - By Mode, as Buffer (not URL) ───
      const cleanTitle = title.replace(/[^\w\s-]/g, '').slice(0, 50) || 'FACELESS-X-MD';
      if (mode === 'doc') {
        await sock.sendMessage(from, { document: buf, mimetype: 'video/mp4', fileName: `${cleanTitle}.mp4`, caption: cap }, { quoted: m })
      } else {
        await sock.sendMessage(from, { video: buf, mimetype: 'video/mp4', fileName: `${cleanTitle}.mp4`, caption: cap }, { quoted: m })
      }
      try { await sock.sendMessage(from, { react: { text: '✅', key: m.key } }) } catch {}
      console.log(`[VIDEO DONE] ${title} | Quality: ${quality}p | Size: ${(buf.length/1024/1024).toFixed(1)}MB`)

    } catch (e) {
      console.log('[VIDEO ERROR]', e.message)
      await reply(`❌ Video error: ${e.message}`).catch(()=>{})
    }
  }
};
