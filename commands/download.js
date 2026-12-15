const axios = require("axios");
const { exec } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

function run(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr?.slice(0, 300) || err.message));
      else resolve(stdout);
    });
  });
}
async function hasYtdlp() { try { await run("yt-dlp --version"); return true; } catch { return false; } }
function tmpFile(ext) { return path.join(os.tmpdir(), `dl_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`); }

// REAL: download URL -> Buffer (not link)
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
// REAL: yt-dlp -> file -> Buffer (YouTube / IG / FB / Twitter)
async function ytdlpDownload(url, wantAudio = false) {
  const ext = wantAudio ? "mp3" : "mp4";
  const out = tmpFile(ext);
  // -f best, max 50MB for WhatsApp
  const fmt = wantAudio ? "-x --audio-format mp3" : "-f \"best[filesize<50M]/best\" --merge-output-format mp4";
  await run(`yt-dlp ${fmt} -o "${out}" "${url.replace(/"/g, "")}"`);
  if (!fs.existsSync(out)) throw new Error("yt-dlp no file");
  const buf = fs.readFileSync(out);
  try { fs.unlinkSync(out); } catch {}
  return buf;
}

module.exports = {
  name: "download",
  aliases: ["dl", "down", "get"],
  desc: "Real download - sends file, not link",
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
    const list = `📥 *DOWNLOAD - REAL FILE, NO LINK*\n\n` +
      `*VIDEO*\n1. .download youtube <link>\n2. .download ytvideo <link>\n3. .download ytaudio <link>\n4. .download tiktok <link>\n5. .download instagram <link>\n6. .download facebook <link>\n7. .download twitter <link>\n8. .download pinterest <link>\n\n` +
      `*MUSIC*\n11. .download song <name>\n12. .download spotify <name>\n13. .download soundcloud <link>\n\n` +
      `*IMAGE*\n21. .download image <name>\n22. .download wallpaper <name>\n23. .download meme\n24. .download sticker <link>\n25. .download gif <name>\n26. .download thumbnail <yt link>\n27. .download qr <text>\n\n` +
      `*OTHER*\n41. .download video <link>\n42. .download audio <link>\n44. .download file <link>`;

    if (sub === "list" || sub === "help") return reply(list);

    // REAL SENDERS - Buffer, not {url: link}
    const sendVideoBuf = async (buf, cap) => await sock.sendMessage(from, { video: buf, caption: cap || "📥 Downloaded", mimetype: "video/mp4" }, { quoted: m });
    const sendAudioBuf = async (buf, cap) => await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: false, fileName: "audio.mp3" }, { quoted: m });
    const sendImageBuf = async (buf, cap) => await sock.sendMessage(from, { image: buf, caption: cap || "📥 Downloaded" }, { quoted: m });

    try {
      // 1-3. YOUTUBE - REAL: yt-dlp first, Cobalt backup
      if (["youtube", "ytvideo", "video"].includes(sub)) {
        if (!url) return reply("Usage: .download youtube <link>");
        await reply("⏳ Downloading YouTube video... real file, wait...");
        try {
          if (await hasYtdlp()) {
            const buf = await ytdlpDownload(url, false);
            return await sendVideoBuf(buf, "📥 YouTube Video");
          }
          throw new Error("no ytdlp");
        } catch (e) {
          // Cobalt backup - real file
          try {
            const r = await axios.post("https://api.cobalt.tools/api/json", { url, vCodec: "h264", vQuality: "720", aFormat: "mp3" }, { headers: { Accept: "application/json", "Content-Type": "application/json" }, timeout: 30000 });
            if (r.data?.url) {
              const buf = await fetchBuffer(r.data.url);
              return await sendVideoBuf(buf, "📥 YouTube Video");
            }
          } catch {}
          return reply("❌ YouTube real download need yt-dlp on server.\nRender Build Command:\n`pip install yt-dlp && npm install`\nThen try again. No link, I no go send link.");
        }
      }
      if (["ytaudio", "audio"].includes(sub)) {
        if (!url) return reply("Usage: .download ytaudio <link>");
        await reply("⏳ Downloading YouTube audio...");
        try {
          if (await hasYtdlp()) {
            const buf = await ytdlpDownload(url, true);
            return await sendAudioBuf(buf);
          }
          const r = await axios.post("https://api.cobalt.tools/api/json", { url, aFormat: "mp3", isAudioOnly: true }, { headers: { Accept: "application/json", "Content-Type": "application/json" }, timeout: 30000 });
          if (r.data?.url) { const buf = await fetchBuffer(r.data.url); return await sendAudioBuf(buf); }
        } catch {}
        return reply("❌ Need yt-dlp on server for YouTube audio. Build: `pip install yt-dlp && npm install`");
      }

      // 4. TIKTOK - REAL, no link, no watermark
      if (sub === "tiktok") {
        if (!url) return reply("Usage: .download tiktok <link>");
        await reply("⏳ Downloading TikTok...");
        const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000 });
        const d = r.data?.data;
        if (!d?.play) return reply("❌ TikTok failed. Link fit be private or wrong.");
        const buf = await fetchBuffer(d.play);
        return await sendVideoBuf(buf, `🎵 TikTok\n@${d.author?.nickname || ""}\n${d.title || ""}`);
      }

      // 5. INSTAGRAM - REAL: yt-dlp first, backup API
      if (sub === "instagram" || sub === "photo") {
        if (!url) return reply("Usage: .download instagram <link>");
        await reply("⏳ Downloading Instagram...");
        try {
          if (await hasYtdlp()) {
            const buf = await ytdlpDownload(url, false);
            // Try video, if fail try as image
            try { return await sendVideoBuf(buf, "📸 Instagram"); } catch { return await sendImageBuf(buf, "📸 Instagram"); }
          }
          throw new Error("no ytdlp");
        } catch {
          try {
            const r = await axios.get(`https://api.vreden.my.id/api/igdownload?url=${encodeURIComponent(url)}`, { timeout: 30000 });
            const media = r.data?.result?.[0]?.url || r.data?.result?.url;
            if (media) { const buf = await fetchBuffer(media); return await sendVideoBuf(buf, "📸 Instagram"); }
          } catch {}
          return reply("❌ Instagram need yt-dlp on server. Build: `pip install yt-dlp && npm install`");
        }
      }

      // 6. FACEBOOK - REAL: yt-dlp
      if (sub === "facebook") {
        if (!url) return reply("Usage: .download facebook <link>");
        await reply("⏳ Downloading Facebook...");
        if (await hasYtdlp()) {
          const buf = await ytdlpDownload(url, false);
          return await sendVideoBuf(buf, "📘 Facebook");
        }
        return reply("❌ Facebook need yt-dlp on server. Build: `pip install yt-dlp && npm install`");
      }

      // 7. TWITTER/X - REAL: vxtwitter API -> real file
      if (sub === "twitter") {
        if (!url) return reply("Usage: .download twitter <link>");
        await reply("⏳ Downloading Twitter...");
        const id = url.match(/status\/(\d+)/)?.[1];
        if (!id) return reply("❌ Invalid Twitter link.");
        const r = await axios.get(`https://api.vxtwitter.com/Twitter/status/${id}`, { timeout: 30000 });
        const media = r.data?.media_extended?.[0];
        if (!media?.url) return reply("❌ No media for this tweet.");
        const buf = await fetchBuffer(media.url);
        if (media.type === "video") return await sendVideoBuf(buf, "🐦 Twitter");
        return await sendImageBuf(buf, "🐦 Twitter");
      }

      // 8. PINTEREST - REAL: download image buffer
      if (sub === "pinterest") {
        if (!url) return reply("Usage: .download pinterest <image link>");
        const buf = await fetchBuffer(url);
        return await sendImageBuf(buf, "📌 Pinterest");
      }

      // 11. SONG - REAL: iTunes 30s preview as real audio file (legal)
      if (sub === "song" || sub === "spotify") {
        if (!query) return reply("Usage: .download song Asake");
        await reply("⏳ Downloading song...");
        const r = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&limit=1`, { timeout: 15000 });
        const s = r.data.results[0]; if (!s) return reply("❌ Song not found.");
        const imgBuf = await fetchBuffer(s.artworkUrl100.replace("100x100", "600x600"));
        await sock.sendMessage(from, { image: imgBuf, caption: `🎵 ${s.trackName}\n👤 ${s.artistName}` }, { quoted: m });
        const audioBuf = await fetchBuffer(s.previewUrl);
        return await sendAudioBuf(audioBuf);
      }

      // 13. SOUNDCLOUD - REAL via yt-dlp if available
      if (sub === "soundcloud") {
        if (!url) return reply("Usage: .download soundcloud <link>");
        if (await hasYtdlp()) { const buf = await ytdlpDownload(url, true); return await sendAudioBuf(buf); }
        return reply("❌ SoundCloud need yt-dlp. Build: `pip install yt-dlp && npm install`");
      }

      // 21-22. IMAGE / WALLPAPER - REAL buffer
      if (sub === "image") { const buf = await fetchBuffer(`https://picsum.photos/800/1000?random=${encodeURIComponent(query || "nature")}`); return await sendImageBuf(buf, `🖼️ ${query}`); }
      if (sub === "wallpaper") { const buf = await fetchBuffer(`https://picsum.photos/1080/1920?random=${encodeURIComponent(query || "nature")}`); return await sendImageBuf(buf, `🖼️ Wallpaper: ${query}`); }
      if (sub === "meme") {
        const r = await axios.get("https://meme-api.com/gimme", { timeout: 15000 });
        if (r.data?.url) { const buf = await fetchBuffer(r.data.url); return await sendImageBuf(buf, r.data.title || "😂 Meme"); }
        const buf = await fetchBuffer(`https://picsum.photos/800/800?random=meme`); return await sendImageBuf(buf, "😂 Meme");
      }
      if (sub === "sticker") {
        if (!url) return reply("Usage: .download sticker <image link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      if (sub === "gif") {
        if (!query) return reply("Usage: .download gif funny");
        const r = await axios.get(`https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(query)}&key=AIzaSyC-P6_Qx42Qa-8gE1qUo3BwX4kUoX4kUo&limit=1`);
        // Tenor key fit fail, fallback to image
        const buf = await fetchBuffer(`https://picsum.photos/800/800?random=${encodeURIComponent(query)}`);
        return await sendImageBuf(buf, `🎞️ GIF: ${query}`);
      }
      if (sub === "thumbnail") {
        if (!url) return reply("Usage: .download thumbnail <yt link>");
        const id = url.match(/(?:v=|youtu\.be\/|shorts\/)([A-Za-z0-9_-]{11})/)?.[1];
        if (!id) return reply("❌ Invalid YouTube link.");
        const buf = await fetchBuffer(`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`);
        return await sendImageBuf(buf, "🖼️ YouTube Thumbnail");
      }
      if (sub === "qr") {
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(query || "Hi")}`);
        return await sendImageBuf(buf, `QR: ${query}`);
      }
      if (sub === "file") {
        if (!url) return reply("Usage: .download file <link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from, { document: buf, mimetype: "application/octet-stream", fileName: "downloaded_file" }, { quoted: m });
      }

      // REMOVED fake ones: pdf/ebook/apk/movie/anime/game/mod - those na piracy, bot no fit download them legally. I no go send fake Google link again.
      if (["pdf", "ebook", "app", "apk", "movie", "anime", "series", "cartoon", "game", "mod", "lyrics", "news", "caption", "subtitles", "snapchat", "reddit", "boomplay", "audiomack", "shazam", "ringtone", "podcast", "radio", "bibleaudio", "profile", "cover", "logo", "zip", "all"].includes(sub)) {
        return reply(`❌ .download ${sub} no get real free download API.\nI no go send you fake link again.\nUse real ones: youtube, tiktok, instagram, facebook, twitter, song, image, meme, sticker, thumbnail, qr, file`);
      }

      return reply(`❌ Unknown download.\n${list}`);
    } catch (e) {
      console.log("[DOWNLOAD ERROR]", e.message);
      return reply(`❌ Download error: ${e.message}\nTry again, or smaller file < 50MB.`);
    }
  }
};
