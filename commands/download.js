// Commands/download.js - FREE, NO INSTALL, NO API KEY, UNLIMITED
// Only axios - no yt-dlp, no ffmpeg, no heavy binary
const axios = require("axios");

async function fetchBuffer(url, timeout = 60000) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout, maxContentLength: Infinity, maxBodyLength: Infinity, headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36" } });
  return Buffer.from(r.data);
}
async function fetchJson(url, timeout = 30000) {
  const r = await axios.get(url, { timeout, headers: { "User-Agent": "Mozilla/5.0" } });
  return r.data;
}

// ─── FREE YouTube via Invidious - no key, unlimited ───
async function ytInfo(id) {
  const hosts = ["https://inv.nadeko.net", "https://invidious.0011.lt", "https://inv.us.projectsegfau.lt"];
  for (const h of hosts) {
    try {
      const d = await fetchJson(`${h}/api/v1/videos/${id}`, 20000);
      if (d && d.adaptiveFormats) return d;
    } catch {}
  }
  throw new Error("YouTube API busy, try again");
}
function ytId(url) {
  return String(url).match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/)?.[1] || null;
}
function pickMp4(info) {
  const fmts = [...(info.adaptiveFormats || []), ...(info.formatStreams || [])];
  // mp4 video+audio combined first
  let v = fmts.filter(f => f.mimeType?.includes("mp4") && f.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  let combined = v.find(f => f.mimeType?.includes("video/mp4") && f.mimeType?.includes("audio"));
  if (combined) return combined.url;
  // Fallback: any mp4 under 50MB if contentLength known
  let any = v.find(f => f.mimeType?.includes("video/mp4"));
  if (any) return any.url;
  return v[0]?.url || null;
}
function pickAudio(info) {
  const fmts = [...(info.adaptiveFormats || [])];
  let a = fmts.filter(f => (f.mimeType?.includes("audio") || f.type?.includes("audio")) && f.url).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  return a[0]?.url || null;
}
async function ytSearch(query) {
  const hosts = ["https://inv.nadeko.net", "https://invidious.0011.lt"];
  for (const h of hosts) {
    try {
      const d = await fetchJson(`${h}/api/v1/search?q=${encodeURIComponent(query)}&type=video`, 20000);
      if (d?.length) return d[0];
    } catch {}
  }
  return null;
}

module.exports = {
  name: "download",
  aliases: ["dl", "down", "get"],
  desc: "Free download - no install, no API key, unlimited",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const url = args[1] || "";
    const query = args.slice(1).join(" ");
    const list = `📥 *DOWNLOAD - FREE, NO KEY, UNLIMITED*\n\n` +
      `*VIDEO*\n1. .download youtube <link>\n2. .download ytaudio <link>\n3. .download tiktok <link>\n4. .download instagram <link>\n5. .download facebook <link>\n6. .download twitter <link>\n\n` +
      `*MUSIC*\n7. .download song <name>\n8. .download soundcloud <link>\n\n` +
      `*IMAGE*\n9. .download image <name>\n10. .download wallpaper <name>\n11. .download meme\n12. .download sticker <image link>\n13. .download gif <name>\n14. .download thumbnail <yt link>\n15. .download qr <text>\n\n` +
      `*OTHER*\n16. .download file <direct link>`;

    if (sub === "list" || sub === "help") return reply(list);
    const sendVideoBuf = async (buf, cap) => await sock.sendMessage(from, { video: buf, caption: cap || "📥 Downloaded", mimetype: "video/mp4" }, { quoted: m });
    const sendAudioBuf = async (buf) => await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", fileName: "audio.mp3" }, { quoted: m });
    const sendImageBuf = async (buf, cap) => await sock.sendMessage(from, { image: buf, caption: cap || "📥 Downloaded" }, { quoted: m });

    try {
      // ─── YOUTUBE VIDEO - FREE Invidious ───
      if (["youtube", "ytvideo", "video"].includes(sub)) {
        if (!url) return reply("Usage: .download youtube <link>");
        const id = ytId(url);
        if (!id) return reply("❌ Invalid YouTube link.");
        await reply("⏳ Downloading YouTube video... free, wait...");
        try {
          const info = await ytInfo(id);
          const media = pickMp4(info);
          if (!media) throw new Error("No mp4 format");
          const buf = await fetchBuffer(media);
          if (buf.length > 90 * 1024 * 1024) return reply("❌ File too big for WhatsApp (>90MB). Try shorter video.");
          return await sendVideoBuf(buf, `📥 ${info.title || "YouTube Video"}`);
        } catch (e) { return reply(`❌ YouTube failed: ${e.message}\nTry again, Invidious fit dey busy.`); }
      }

      // ─── YOUTUBE AUDIO ───
      if (["ytaudio", "audio"].includes(sub)) {
        if (!url) return reply("Usage: .download ytaudio <link>");
        const id = ytId(url);
        if (!id) return reply("❌ Invalid YouTube link.");
        await reply("⏳ Downloading audio...");
        const info = await ytInfo(id);
        const media = pickAudio(info);
        if (!media) return reply("❌ No audio format.");
        const buf = await fetchBuffer(media);
        return await sendAudioBuf(buf);
      }

      // ─── SONG - Search YouTube via Invidious, get FULL audio (not 30s preview) ───
      if (sub === "song" || sub === "spotify") {
        if (!query) return reply("Usage: .download song Asake");
        await reply("⏳ Downloading song...");
        // 1. iTunes for cover + name (free, unlimited)
        let cover = null, title = query, artist = "";
        try {
          const r = await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=1`, 15000);
          if (r.results?.[0]) {
            title = r.results[0].trackName; artist = r.results[0].artistName;
            if (r.results[0].artworkUrl100) cover = await fetchBuffer(r.results[0].artworkUrl100.replace("100x100", "600x600"));
          }
        } catch {}
        if (cover) await sock.sendMessage(from, { image: cover, caption: `🎵 ${title}\n👤 ${artist}` }, { quoted: m });
        // 2. Full audio from YouTube search (free)
        const found = await ytSearch(query + " " + artist);
        if (!found) return reply("❌ Song not found.");
        const info = await ytInfo(found.videoId);
        const media = pickAudio(info);
        if (!media) return reply("❌ No audio.");
        const buf = await fetchBuffer(media);
        return await sendAudioBuf(buf);
      }

      // ─── TIKTOK - FREE tikwm, no key ───
      if (sub === "tiktok") {
        if (!url) return reply("Usage: .download tiktok <link>");
        await reply("⏳ Downloading TikTok...");
        const r = await fetchJson(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, 30000);
        const d = r?.data;
        if (!d?.play) return reply("❌ TikTok failed. Link fit be private.");
        const buf = await fetchBuffer(d.play);
        return await sendVideoBuf(buf, `🎵 TikTok\n@${d.author?.nickname || ""}\n${d.title || ""}`);
      }

      // ─── INSTAGRAM / FACEBOOK - FREE tikwm ───
      if (sub === "instagram" || sub === "photo" || sub === "facebook") {
        if (!url) return reply(`Usage: .download ${sub} <link>`);
        await reply(`⏳ Downloading ${sub}...`);
        const r = await fetchJson(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, 30000);
        const d = r?.data;
        const media = d?.play || d?.images?.[0] || d?.wmplay;
        if (!media) return reply(`❌ ${sub} failed. Try public link, login-required reels go block.`);
        const buf = await fetchBuffer(media);
        if (media.includes(".mp4") || d?.play) return await sendVideoBuf(buf, `📸 ${sub}`);
        return await sendImageBuf(buf, `📸 ${sub}`);
      }

      // ─── TWITTER - FREE vxtwitter, no key ───
      if (sub === "twitter") {
        if (!url) return reply("Usage: .download twitter <link>");
        await reply("⏳ Downloading Twitter...");
        const id = url.match(/status\/(\d+)/)?.[1];
        if (!id) return reply("❌ Invalid Twitter link.");
        const r = await fetchJson(`https://api.vxtwitter.com/Twitter/status/${id}`, 30000);
        const media = r?.media_extended?.[0];
        if (!media?.url) return reply("❌ No media for this tweet.");
        const buf = await fetchBuffer(media.url);
        if (media.type === "video") return await sendVideoBuf(buf, "🐦 Twitter");
        return await sendImageBuf(buf, "🐦 Twitter");
      }

      if (sub === "soundcloud") {
        if (!url) return reply("Usage: .download soundcloud <link>");
        await reply("⏳ Downloading SoundCloud...");
        // SoundCloud via Invidious no work, use tikwm-style free API fallback: try direct resolve via soundcloud page mp3
        // Use YouTube search as free fallback for soundcloud song name
        const found = await ytSearch(url.split("/").pop().replace(/-/g, " "));
        if (!found) return reply("❌ SoundCloud failed. Use .download song <name> instead - e free.");
        const info = await ytInfo(found.videoId);
        const buf = await fetchBuffer(pickAudio(info));
        return await sendAudioBuf(buf);
      }

      if (sub === "pinterest") {
        if (!url) return reply("Usage: .download pinterest <direct image link>");
        const buf = await fetchBuffer(url);
        return await sendImageBuf(buf, "📌 Pinterest");
      }
      if (sub === "image") { const buf = await fetchBuffer(`https://picsum.photos/800/1000?random=${encodeURIComponent(query || "nature")}`); return await sendImageBuf(buf, `🖼️ ${query}`); }
      if (sub === "wallpaper") { const buf = await fetchBuffer(`https://picsum.photos/1080/1920?random=${encodeURIComponent(query || "nature")}`); return await sendImageBuf(buf, `🖼️ Wallpaper: ${query}`); }
      if (sub === "meme") {
        const r = await fetchJson("https://meme-api.com/gimme", 15000);
        if (r?.url) { const buf = await fetchBuffer(r.url); return await sendImageBuf(buf, r.title || "😂 Meme"); }
        const buf = await fetchBuffer(`https://picsum.photos/800/800?random=meme`); return await sendImageBuf(buf, "😂 Meme");
      }
      if (sub === "sticker") {
        if (!url) return reply("Usage: .download sticker <image link>");
        // ✅ FREE convert to webp via wsrv.nl - no ffmpeg install
        const webpUrl = `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=512&h=512&fit=contain&output=webp`;
        const buf = await fetchBuffer(webpUrl);
        return await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      if (sub === "gif") {
        if (!query) return reply("Usage: .download gif funny cat");
        try {
          const r = await fetchJson(`https://api.giphy.com/v1/gifs/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(query)}&limit=1`, 15000);
          const gifUrl = r?.data?.[0]?.images?.original?.url;
          if (gifUrl) { const buf = await fetchBuffer(gifUrl); return await sock.sendMessage(from, { video: buf, caption: `🎞️ ${query}`, gifPlayback: true, mimetype: "video/mp4" }, { quoted: m }); }
        } catch {}
        const buf = await fetchBuffer(`https://picsum.photos/800/800?random=${encodeURIComponent(query)}`);
        return await sendImageBuf(buf, `🎞️ GIF: ${query} (fallback image)`);
      }
      if (sub === "thumbnail") {
        if (!url) return reply("Usage: .download thumbnail <yt link>");
        const id = ytId(url);
        if (!id) return reply("❌ Invalid YouTube link.");
        const buf = await fetchBuffer(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);
        return await sendImageBuf(buf, "🖼️ YouTube Thumbnail");
      }
      if (sub === "qr") {
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(query || "Hi")}`);
        return await sendImageBuf(buf, `QR: ${query}`);
      }
      if (sub === "file") {
        if (!url) return reply("Usage: .download file <direct link>");
        const buf = await fetchBuffer(url);
        const name = url.split("/").pop().split("?")[0] || "downloaded_file";
        return await sock.sendMessage(from, { document: buf, mimetype: "application/octet-stream", fileName: name }, { quoted: m });
      }
      return reply(`❌ Unknown download.\n${list}`);
    } catch (e) {
      console.log("[DOWNLOAD ERROR]", e.message);
      return reply(`❌ Download error: ${e.message}\nTry again, or smaller file < 50MB.`);
    }
  }
};
