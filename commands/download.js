const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const ffmpeg = require("ffmpeg-static");
const fluentFfmpeg = require("fluent-ffmpeg");
fluentFfmpeg.setFfmpegPath(ffmpeg);

function tmpFile(ext) { return path.join(os.tmpdir(), `dl_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`); }
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: Infinity, maxBodyLength: Infinity, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
// REAL: yt-dlp-exec -> file -> Buffer
async function ytdlpDownload(url, wantAudio = false) {
  const clean = String(url).replace(/"/g, "").replace(/`/g, "");
  const base = tmpFile(wantAudio ? "mp3" : "mp4");
  // yt-dlp-exec go add extension by itself, so use base without ext logic - use %(ext)s
  const outTemplate = base.replace(/\.(mp3|mp4)$/, "") + ".%(ext)s";
  if (wantAudio) {
    await ytdlp(clean, { extractAudio: true, audioFormat: "mp3", audioQuality: "0", output: outTemplate, noPlaylist: true, maxFilesize: "50M" });
    const file = base; // .mp3
    if (!fs.existsSync(file)) throw new Error("yt-dlp no produce mp3");
    const buf = fs.readFileSync(file);
    try { fs.unlinkSync(file); } catch {}
    return buf;
  } else {
    await ytdlp(clean, { format: "mp4[height<=720]/best[height<=720]", remuxVideo: "mp4", recodeVideo: "mp4", output: outTemplate, noPlaylist: true, maxFilesize: "50M" });
    let file = base;
    if (!fs.existsSync(file)) {
      // yt-dlp fit output .webm or .mkv, find am
      const dir = os.tmpdir();
      const prefix = path.basename(base).split(".")[0];
      const found = fs.readdirSync(dir).find(f => f.startsWith(prefix));
      if (found) file = path.join(dir, found);
    }
    if (!fs.existsSync(file)) throw new Error("yt-dlp no produce file");
    const buf = fs.readFileSync(file);
    try { fs.unlinkSync(file); } catch {}
    if (buf.length > 90 * 1024 * 1024) throw new Error("File too big for WhatsApp (>90MB)");
    return buf;
  }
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
      `*VIDEO*\n1. .download youtube <link>\n2. .download ytaudio <link>\n3. .download tiktok <link>\n4. .download instagram <link>\n5. .download facebook <link>\n6. .download twitter <link>\n\n` +
      `*MUSIC*\n7. .download song <name>\n8. .download soundcloud <link>\n\n` +
      `*IMAGE*\n9. .download image <name>\n10. .download wallpaper <name>\n11. .download meme\n12. .download sticker <image link>\n13. .download gif <name>\n14. .download thumbnail <yt link>\n15. .download qr <text>\n\n` +
      `*OTHER*\n16. .download file <direct link>`;

    if (sub === "list" || sub === "help") return reply(list);
    const sendVideoBuf = async (buf, cap) => await sock.sendMessage(from, { video: buf, caption: cap || "📥 Downloaded", mimetype: "video/mp4" }, { quoted: m });
    const sendAudioBuf = async (buf) => await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: false, fileName: "audio.mp3" }, { quoted: m });
    const sendImageBuf = async (buf, cap) => await sock.sendMessage(from, { image: buf, caption: cap || "📥 Downloaded" }, { quoted: m });

    try {
      if (["youtube", "ytvideo", "video"].includes(sub)) {
        if (!url) return reply("Usage: .download youtube <link>");
        await reply("⏳ Downloading YouTube video... real file, wait...");
        try {
          const buf = await ytdlpDownload(url, false);
          return await sendVideoBuf(buf, "📥 YouTube Video");
        } catch (e) { return reply(`❌ YouTube failed: ${e.message}\nTry short video < 5 mins, < 50MB.`); }
      }
      if (["ytaudio", "audio"].includes(sub)) {
        if (!url) return reply("Usage: .download ytaudio <link>");
        await reply("⏳ Downloading audio...");
        try { const buf = await ytdlpDownload(url, true); return await sendAudioBuf(buf); }
        catch (e) { return reply(`❌ Audio failed: ${e.message}`); }
      }
      if (sub === "tiktok") {
        if (!url) return reply("Usage: .download tiktok <link>");
        await reply("⏳ Downloading TikTok...");
        const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000 });
        const d = r.data?.data;
        if (!d?.play) return reply("❌ TikTok failed. Link fit be private.");
        const buf = await fetchBuffer(d.play);
        return await sendVideoBuf(buf, `🎵 TikTok\n@${d.author?.nickname || ""}\n${d.title || ""}`);
      }
      if (sub === "instagram" || sub === "photo") {
        if (!url) return reply("Usage: .download instagram <link>");
        await reply("⏳ Downloading Instagram...");
        try {
          const buf = await ytdlpDownload(url, false);
          try { return await sendVideoBuf(buf, "📸 Instagram"); } catch { return await sendImageBuf(buf, "📸 Instagram"); }
        } catch (e) {
          try {
            const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000 });
            const d = r.data?.data;
            const media = d?.play || d?.images?.[0];
            if (media) { const buf = await fetchBuffer(media); return await sendVideoBuf(buf, "📸 Instagram"); }
          } catch {}
          return reply(`❌ Instagram failed: ${e.message}\nIG dey block login-required reels. Try public reel.`);
        }
      }
      if (sub === "facebook") {
        if (!url) return reply("Usage: .download facebook <link>");
        await reply("⏳ Downloading Facebook...");
        try { const buf = await ytdlpDownload(url, false); return await sendVideoBuf(buf, "📘 Facebook"); }
        catch (e) { return reply(`❌ Facebook failed: ${e.message}`); }
      }
      if (sub === "twitter") {
        if (!url) return reply("Usage: .download twitter <link>");
        await reply("⏳ Downloading Twitter...");
        try { const buf = await ytdlpDownload(url, false); return await sendVideoBuf(buf, "🐦 Twitter"); }
        catch {
          const id = url.match(/status\/(\d+)/)?.[1];
          if (!id) return reply("❌ Invalid Twitter link.");
          const r = await axios.get(`https://api.vxtwitter.com/Twitter/status/${id}`, { timeout: 30000 });
          const media = r.data?.media_extended?.[0];
          if (!media?.url) return reply("❌ No media for this tweet.");
          const buf = await fetchBuffer(media.url);
          if (media.type === "video") return await sendVideoBuf(buf, "🐦 Twitter");
          return await sendImageBuf(buf, "🐦 Twitter");
        }
      }
      if (sub === "pinterest") {
        if (!url) return reply("Usage: .download pinterest <direct image link>\nPin link no go work, use image link.");
        const buf = await fetchBuffer(url);
        return await sendImageBuf(buf, "📌 Pinterest");
      }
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
      if (sub === "soundcloud") {
        if (!url) return reply("Usage: .download soundcloud <link>");
        const buf = await ytdlpDownload(url, true);
        return await sendAudioBuf(buf);
      }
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
        if (!query) return reply("Usage: .download gif funny cat");
        // Tenor need real API key - use Giphy public beta key, no fake key
        try {
          const r = await axios.get(`https://api.giphy.com/v1/gifs/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(query)}&limit=1`, { timeout: 15000 });
          const gifUrl = r.data?.data?.[0]?.images?.original?.url;
          if (gifUrl) { const buf = await fetchBuffer(gifUrl); return await sock.sendMessage(from, { video: buf, caption: `🎞️ ${query}`, gifPlayback: true, mimetype: "video/mp4" }, { quoted: m }); }
        } catch {}
        const buf = await fetchBuffer(`https://picsum.photos/800/800?random=${encodeURIComponent(query)}`);
        return await sendImageBuf(buf, `🎞️ GIF: ${query} (fallback image)`);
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
