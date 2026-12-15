const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const ytdl = require("@distube/ytdl-core");
const fs = require("fs");
const path = require("path");
const os = require("os");

function tmpFile(ext) { return path.join(os.tmpdir(), `media_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`); }
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 30000, maxContentLength: Infinity, maxBodyLength: Infinity, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
// YouTube via ytdl-core - no yt-dlp binary needed, works on Render
async function ytBuffer(url, audio = false) {
  if (!ytdl.validateURL(url)) throw new Error("Invalid YouTube link.");
  const info = await ytdl.getInfo(url);
  const format = audio
    ? ytdl.chooseFormat(info.formats, { quality: "highestaudio", filter: "audioonly" })
    : ytdl.chooseFormat(info.formats, { quality: "18" }) || ytdl.chooseFormat(info.formats, { filter: "videoandaudio" });
  if (!format || !format.url) throw new Error("No YouTube format found.");
  // Limit to 50MB for WhatsApp
  const buf = await fetchBuffer(format.url);
  if (buf.length > 50 * 1024 * 1024) throw new Error("Video too big for WhatsApp (over 50MB). Try shorter video.");
  return buf;
}
// Instagram / Facebook / Twitter via Cobalt API - no yt-dlp needed
async function cobaltBuffer(url) {
  const r = await axios.post("https://api.cobalt.tools/api/json", { url, videoQuality: "720", filenamePattern: "basic" }, { headers: { "Content-Type": "application/json", Accept: "application/json" }, timeout: 30000 });
  const data = r.data;
  const mediaUrl = data?.url || data?.picker?.[0]?.url;
  if (!mediaUrl) throw new Error("Could not download. Link may be private or unsupported.");
  return await fetchBuffer(mediaUrl);
}
async function getTarget(sock, m, from, ctx, types) {
  for (const t of types) {
    if (m.message?.[t]) return m;
    const q = ctx.quotedMessage;
    if (q?.[t]) return { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q };
  }
  return null;
}

module.exports = {
  name: "media",
  aliases: ["med", "mdia"],
  desc: "Media tools - real file, not link",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const url = args[1] || "";
    const text = args.slice(1).join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};
    const list = `🎬 *MEDIA - REAL FILE*\n\n1. .media yt <link>\n2. .media ytmp3 <link>\n3. .media tiktok <link>\n4. .media ig <link>\n5. .media fb <link>\n6. .media twitter <link>\n7. .media song <name>\n8. .media image <name>\n9. .media wallpaper <name>\n10. .media sticker\n11. .media toimg\n12. .media tovideo\n13. .media toaudio\n14. .media tovoice\n15. .media meme <text>\n16. .media gif <name>\n17. .media mp3 <direct link>\n18. .media mp4 <direct link>\n19. .media qr <text>\n20. .media screenshot <link>`;
    if (sub === "list" || sub === "help") return reply(list);

    try {
      if (sub === "yt") {
        if (!url) return reply("Usage: .media yt <youtube link>");
        await reply("⏳ Downloading YouTube video...");
        const buf = await ytBuffer(url, false);
        return await sock.sendMessage(from, { video: buf, caption: "🎬 YouTube Video", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "ytmp3") {
        if (!url) return reply("Usage: .media ytmp3 <link>");
        await reply("⏳ Downloading audio...");
        const buf = await ytBuffer(url, true);
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", fileName: "audio.mp3" }, { quoted: m });
      }
      if (sub === "tiktok") {
        if (!url) return reply("Usage: .media tiktok <link>");
        await reply("⏳ Downloading TikTok...");
        const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000 });
        const v = r.data?.data?.play;
        if (!v) return reply("❌ TikTok failed. Private or wrong link.");
        const buf = await fetchBuffer(v);
        return await sock.sendMessage(from, { video: buf, caption: "TikTok - No Watermark", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "ig") {
        if (!url) return reply("Usage: .media ig <link>");
        await reply("⏳ Downloading Instagram...");
        const buf = await cobaltBuffer(url);
        try { return await sock.sendMessage(from, { video: buf, caption: "📸 Instagram", mimetype: "video/mp4" }, { quoted: m }); }
        catch { return await sock.sendMessage(from, { image: buf, caption: "📸 Instagram" }, { quoted: m }); }
      }
      if (sub === "fb") {
        if (!url) return reply("Usage: .media fb <link>");
        await reply("⏳ Downloading Facebook...");
        const buf = await cobaltBuffer(url);
        return await sock.sendMessage(from, { video: buf, caption: "📘 Facebook", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "twitter") {
        if (!url) return reply("Usage: .media twitter <link>");
        await reply("⏳ Downloading Twitter...");
        const buf = await cobaltBuffer(url);
        return await sock.sendMessage(from, { video: buf, caption: "🐦 Twitter", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "song") {
        if (!text) return reply("Usage: .media song Asake - Why Love");
        const r = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&limit=1`, { timeout: 15000 });
        const s = r.data.results[0]; if (!s) return reply("❌ Song not found.");
        const buf = await fetchBuffer(s.previewUrl);
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", fileName: `${s.trackName}.mp3` }, { quoted: m });
      }
      if (sub === "image") {
        if (!text) return reply("Usage: .media image cat");
        const buf = await fetchBuffer(`https://picsum.photos/800/600?random=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `🖼️ Image: ${text}` }, { quoted: m });
      }
      if (sub === "wallpaper") {
        const q = text || "nature";
        const buf = await fetchBuffer(`https://picsum.photos/1080/1920?random=${encodeURIComponent(q)}`);
        return await sock.sendMessage(from, { image: buf, caption: `🌄 Wallpaper: ${q}` }, { quoted: m });
      }
      if (sub === "sticker") {
        const target = await getTarget(sock, m, from, ctx, ["imageMessage"]);
        if (!target) return reply("Reply to image with .media sticker");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { sticker: Buffer.from(buf) }, { quoted: m });
      }
      if (sub === "toimg") {
        const target = await getTarget(sock, m, from, ctx, ["stickerMessage"]);
        if (!target) return reply("Reply to sticker with .media toimg");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { image: Buffer.from(buf) }, { quoted: m });
      }
      if (sub === "tovideo") {
        const target = await getTarget(sock, m, from, ctx, ["stickerMessage"]);
        if (!target) return reply("Reply to sticker with .media tovideo");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { video: Buffer.from(buf), caption: "Sticker to Video", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "toaudio") {
        const target = await getTarget(sock, m, from, ctx, ["videoMessage"]);
        if (!target) return reply("Reply to video with .media toaudio");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { audio: Buffer.from(buf), mimetype: "audio/mp4" }, { quoted: m });
      }
      if (sub === "tovoice") {
        const target = await getTarget(sock, m, from, ctx, ["audioMessage"]);
        if (!target) return reply("Reply to audio with .media tovoice");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { audio: Buffer.from(buf), mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: m });
      }
      if (["crop", "blur", "grayscale", "invert", "rotate", "resize", "compress"].includes(sub)) {
        return reply(`❌ .media ${sub} needs sharp library.\nInstall: npm install sharp`);
      }
      if (sub === "meme") {
        if (!text) return reply("Usage: .media meme Hello World");
        const r = await axios.get("https://meme-api.com/gimme", { timeout: 15000 });
        const buf = await fetchBuffer(r.data.url);
        return await sock.sendMessage(from, { image: buf, caption: `${text}\n\n${r.data.title}` }, { quoted: m });
      }
      if (sub === "gif") {
        const q = text || "funny";
        const r = await axios.get(`https://api.giphy.com/v1/gifs/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(q)}&limit=1`, { timeout: 15000 });
        const gifUrl = r.data?.data?.[0]?.images?.original?.url;
        if (!gifUrl) return reply("❌ GIF not found.");
        const buf = await fetchBuffer(gifUrl);
        return await sock.sendMessage(from, { video: buf, caption: `GIF: ${q}`, gifPlayback: true, mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "mp3") {
        if (!url) return reply("Usage: .media mp3 <direct mp3 link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4" }, { quoted: m });
      }
      if (sub === "mp4") {
        if (!url) return reply("Usage: .media mp4 <direct mp4 link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from, { video: buf, caption: "MP4", mimetype: "video/mp4" }, { quoted: m });
      }
      if (sub === "pdf") return reply(`❌ .media pdf has no free API. Use Google Docs to convert text to PDF.`);
      if (sub === "qr") {
        if (!text) return reply("Usage: .media qr Hello");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `QR: ${text}` }, { quoted: m });
      }
      if (sub === "screenshot") {
        if (!url) return reply("Usage: .media screenshot https://google.com");
        const buf = await fetchBuffer(`https://image.thum.io/get/width/800/${url}`);
        return await sock.sendMessage(from, { image: buf, caption: `Screenshot: ${url}` }, { quoted: m });
      }
      if (sub === "emoji") return reply("❌ .media emoji needs emoji-to-sticker API. Use WhatsApp emoji sticker directly.");
      if (sub === "video") return reply("❌ Use .media yt <youtube link> for real video.");
      return reply(`❌ Unknown media.\n${list}`);
    } catch (e) { console.log("[MEDIA ERROR]", e.message); return reply(`❌ Media error: ${e.message}`); }
  }
};
