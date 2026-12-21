"use strict";
// FACELESS TECH - AUDIO STICKER 30 IN 1 - FIXED v3 FINAL
// FIXES:
// 1. .addaudio <song name> NOW downloads song (Piped/SoundCloud) + merges into video
// 2. Uses downloadMediaMessage from baileys, NOT sock.downloadMediaMessage
// 3. ffmpeg-static with chmod + fallback, voice-note (opus) conversion fixed

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const yts = require("yt-search");
const ytdlp = require("yt-dlp-exec");

let FFMPEG_BIN = "ffmpeg";
try {
  const staticBin = require("ffmpeg-static");
  if (staticBin && fs.existsSync(staticBin)) {
    try { fs.chmodSync(staticBin, 0o755); } catch {}
    FFMPEG_BIN = staticBin;
  }
} catch {}
console.log("[AUDIOSTICKER] FFmpeg bin:", FFMPEG_BIN);

const MAX_INPUT = 25 * 1024 * 1024;
const MAX_OUTPUT = 85 * 1024 * 1024;
const TIMEOUT = 90000;
const HEADERS = { "User-Agent": "Mozilla/5.0", "Accept": "*/*" };

function tempFile(ext) { return path.join(os.tmpdir(), `faceless_${crypto.randomBytes(12).toString("hex")}.${ext}`); }
function removeFile(f) { try { if (f && fs.existsSync(f)) fs.unlinkSync(f); } catch {} }
function runFFmpeg(args, timeout = TIMEOUT) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG_BIN, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = ""; let settled = false;
    const timer = setTimeout(() => { child.kill("SIGKILL"); if (!settled) { settled = true; reject(new Error("FFmpeg operation timed out.")); } }, timeout);
    child.stderr.on("data", d => { stderr += d.toString(); if (stderr.length > 12000) stderr = stderr.slice(-12000); });
    child.on("error", e => { clearTimeout(timer); if (settled) return; settled = true; if (e.code === "ENOENT") reject(new Error("FFmpeg binary not found. Run: npm install ffmpeg-static")); else reject(e); });
    child.on("close", code => { clearTimeout(timer); if (settled) return; settled = true; if (code !== 0) reject(new Error((stderr.trim() || `FFmpeg exited with code ${code}`).slice(-1200))); else resolve(true); });
  });
}
let ffmpegAvailable = null;
async function checkFFmpeg() {
  if (ffmpegAvailable !== null) return ffmpegAvailable;
  try { await runFFmpeg(["-version"], 10000); ffmpegAvailable = true; } catch { ffmpegAvailable = false; }
  return ffmpegAvailable;
}
function unwrapMessage(message) {
  let cur = message || {};
  for (let i = 0; i < 8; i++) {
    const next = cur.ephemeralMessage?.message || cur.viewOnceMessage?.message || cur.viewOnceMessageV2?.message || cur.documentWithCaptionMessage?.message;
    if (!next) break; cur = next;
  }
  return cur;
}
function getContext(m) {
  const msg = unwrapMessage(m?.message);
  for (const k of Object.keys(msg)) { const info = msg[k]?.contextInfo; if (info) return info; }
  return {};
}
function identifyMedia(message) {
  const content = unwrapMessage(message);
  if (content.videoMessage) return { type: "video", message: content };
  if (content.imageMessage) return { type: "image", message: content };
  if (content.audioMessage) return { type: "audio", message: content };
  if (content.stickerMessage) return { type: "sticker", message: content };
  if (content.documentMessage) {
    const mime = content.documentMessage.mimetype || "";
    if (mime.startsWith("video/")) return { type: "video", message: content };
    if (mime.startsWith("image/")) return { type: "image", message: content };
    if (mime.startsWith("audio/")) return { type: "audio", message: content };
  }
  return null;
}
// FIXED: Use baileys downloadMediaMessage, not sock.downloadMediaMessage
async function downloadOne(sock, target) {
  const buf = await downloadMediaMessage(target, "buffer", {}, {
    logger: sock.logger || { level: "silent", child: () => ({ level: "silent" }) },
    reuploadRequest: sock.updateMediaMessage ? sock.updateMediaMessage.bind(sock) : undefined
  });
  const data = Buffer.from(buf);
  if (!data.length) throw new Error("Media download returned empty file.");
  if (data.length > MAX_INPUT) throw new Error("Media exceeds 25 MB limit.");
  return data;
}
async function getMedia(sock, m, from) {
  const cur = identifyMedia(m?.message);
  if (cur) return { buffer: await downloadOne(sock, m), type: cur.type };
  const ctx = getContext(m);
  const q = identifyMedia(ctx.quotedMessage);
  if (!q) return null;
  if (!ctx.stanzaId) throw new Error("Quoted message ID is missing.");
  const target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: ctx.quotedMessage };
  return { buffer: await downloadOne(sock, target), type: q.type };
}
async function getBothMedia(sock, m, from) {
  const cur = identifyMedia(m?.message);
  const ctx = getContext(m);
  const q = ctx.quotedMessage ? identifyMedia(ctx.quotedMessage) : null;
  let videoBuf = null, audioBuf = null, imageBuf = null;
  const assign = (type, buf) => { if (type === "video") videoBuf = buf; if (type === "audio") audioBuf = buf; if (type === "image" || type === "sticker") imageBuf = buf; };
  if (cur) { const b = await downloadOne(sock, m); assign(cur.type, b); }
  if (q && ctx.stanzaId) {
    const target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: ctx.quotedMessage };
    const b = await downloadOne(sock, target); assign(q.type, b);
  }
  return { videoBuf, audioBuf, imageBuf, curType: cur?.type, quotedType: q?.type };
}
function verifyOutput(file) {
  if (!fs.existsSync(file)) throw new Error("FFmpeg did not create output file.");
  const size = fs.statSync(file).size;
  if (size < 100) throw new Error("Converted file is empty.");
  if (size > MAX_OUTPUT) throw new Error("Converted file exceeds 85 MB.");
  return fs.readFileSync(file);
}
async function convertImageToSticker(buffer) {
  const input = tempFile("input"); const output = tempFile("webp");
  fs.writeFileSync(input, buffer);
  try { await runFFmpeg(["-y", "-i", input, "-frames:v", "1", "-vf", "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba", "-c:v", "libwebp", "-quality", "85", "-compression_level", "6", output]); return verifyOutput(output); }
  finally { removeFile(input); removeFile(output); }
}
async function convertVideoToSticker(buffer) {
  const input = tempFile("mp4"); const output = tempFile("webp");
  fs.writeFileSync(input, buffer);
  try { await runFFmpeg(["-y", "-i", input, "-t", "8", "-an", "-vf", "fps=12,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p", "-c:v", "libwebp", "-quality", "70", "-compression_level", "4", "-loop", "0", "-preset", "default", output]); return verifyOutput(output); }
  finally { removeFile(input); removeFile(output); }
}
async function extractAudio(buffer, voice = false) {
  const input = tempFile("mp4"); const output = tempFile(voice ? "ogg" : "mp3");
  fs.writeFileSync(input, buffer);
  try {
    const args = ["-y", "-i", input, "-vn", "-t", "120"];
    if (voice) args.push("-c:a", "libopus", "-b:a", "64k", "-ac", "1", "-ar", "48000", "-f", "ogg");
    else args.push("-c:a", "libmp3lame", "-b:a", "128k");
    args.push(output); await runFFmpeg(args); return verifyOutput(output);
  } finally { removeFile(input); removeFile(output); }
}
// FIXED: Re-encode video too (not -c:v copy) - fixes opus / no-audio / codec mismatch
async function mergeAudioIntoVideo(videoBuf, audioBuf) {
  const vIn = tempFile("mp4"); const aIn = tempFile("input_audio"); const out = tempFile("mp4");
  fs.writeFileSync(vIn, videoBuf); fs.writeFileSync(aIn, audioBuf);
  try {
    await runFFmpeg(["-y", "-i", vIn, "-i", aIn, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "128k", "-pix_fmt", "yuv420p", "-shortest", "-movflags", "+faststart", out]);
    return verifyOutput(out);
  } finally { removeFile(vIn); removeFile(aIn); removeFile(out); }
}
async function imagePlusAudioToVideo(imageBuf, audioBuf) {
  const iIn = tempFile("jpg"); const aIn = tempFile("input_audio"); const out = tempFile("mp4");
  fs.writeFileSync(iIn, imageBuf); fs.writeFileSync(aIn, audioBuf);
  try {
    await runFFmpeg(["-y", "-loop", "1", "-i", iIn, "-i", aIn, "-c:v", "libx264", "-tune", "stillimage", "-c:a", "aac", "-b:a", "128k", "-pix_fmt", "yuv420p", "-shortest", out]);
    return verifyOutput(out);
  } finally { removeFile(iIn); removeFile(aIn); removeFile(out); }
}

// ===== NEW: Download song by name for .addaudio <song> =====
const PIPED = ["https://piped.video","https://pipedapi.kavin.rocks","https://pipedapi-libre.kavin.rocks","https://pipedapi.adminforge.de"];
async function downloadSongByName(query) {
  const res = await yts(query);
  const v = res.videos?.[0];
  if (!v) throw new Error("Song not found on YouTube search.");
  // 1. Piped first
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${v.videoId}`, { timeout: 15000, headers: HEADERS });
      const streams = r.data?.audioStreams || [];
      if (!streams.length) continue;
      streams.sort((a,b)=>(b.bitrate||0)-(a.bitrate||0));
      const dl = await axios.get(streams[0].url, { responseType: "arraybuffer", timeout: 60000, headers: HEADERS, maxContentLength: MAX_INPUT });
      if (dl.data?.byteLength > 1000) return { buffer: Buffer.from(dl.data), title: v.title, author: v.author?.name || "Unknown", thumbnail: v.thumbnail };
    } catch {}
  }
  // 2. SoundCloud via yt-dlp
  try {
    const sc = await axios.get(`https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`, { headers: HEADERS, timeout: 15000 });
    const match = sc.data.match(/soundcloud\.com\/[^"]+\/[^"\/\s]+/g);
    if (match) {
      const url = "https://" + match.find(u=>!u.includes("/search") && !u.includes("/tags"));
      if (url) {
        const tmp = tempFile("mp3");
        await ytdlp(url, { output: tmp, format: "bestaudio/best", noPlaylist: true, quiet: true, noWarnings: true });
        if (fs.existsSync(tmp)) { const buf = fs.readFileSync(tmp); removeFile(tmp); if (buf.length > 1000) return { buffer: buf, title: v.title, author: v.author?.name||"Unknown", thumbnail: v.thumbnail }; }
      }
    }
  } catch {}
  throw new Error("Could not download song - YouTube blocked Render IP, try with attached audio instead.");
}

async function downloadImage(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 25000, maxContentLength: 15 * 1024 * 1024, headers: HEADERS });
  return Buffer.from(r.data);
}
async function sendSticker(sock, from, m, buffer) { return sock.sendMessage(from, { sticker: buffer }, { quoted: m }); }
async function sendTTS(sock, from, m, text) {
  if (!text) throw new Error("Enter text after tts.");
  if (text.length > 200) throw new Error("TTS text must not exceed 200 characters.");
  const url = "https://translate.google.com/translate_tts" + `?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text)}`;
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 30000, headers: HEADERS, maxContentLength: 5 * 1024 * 1024 });
  const audio = Buffer.from(r.data);
  if (audio.length < 100) throw new Error("TTS provider returned invalid audio.");
  return sock.sendMessage(from, { audio, mimetype: "audio/mpeg", ptt: false }, { quoted: m });
}
const PRESETS = {
  hug: ["waifu", "hug"], pat: ["waifu", "pat"], slap: ["waifu", "slap"], dance: ["waifu", "dance"],
  love: ["waifu", "waifu"], happy: ["waifu", "happy"], sad: ["waifu", "cry"], laugh: ["waifu", "smile"],
  cry: ["waifu", "cry"], hello: ["waifu", "wave"], bye: ["waifu", "wave"], birthday: ["waifu", "happy"],
  thankyou: ["waifu", "smile"], sorry: ["waifu", "cry"], funny: ["waifu", "smile"], cat: ["cat"],
  dog: ["dog"], anime: ["waifu", "waifu"], meme: ["meme"], fire: ["waifu", "smile"], cool: ["waifu", "smug"], random: ["waifu", "waifu"]
};
async function getPresetImage(name) {
  const preset = PRESETS[name]; if (!preset) throw new Error("Unknown sticker preset.");
  let url;
  if (preset[0] === "waifu") { const r = await axios.get(`https://api.waifu.pics/sfw/${preset[1]}`, { timeout: 20000, headers: HEADERS }); url = r.data?.url; }
  if (preset[0] === "cat") { const r = await axios.get("https://api.thecatapi.com/v1/images/search", { timeout: 20000, headers: HEADERS }); url = r.data?.[0]?.url; }
  if (preset[0] === "dog") { const r = await axios.get("https://dog.ceo/api/breeds/image/random", { timeout: 20000, headers: HEADERS }); url = r.data?.message; }
  if (preset[0] === "meme") { const r = await axios.get("https://meme-api.com/gimme", { timeout: 20000, headers: HEADERS }); url = r.data?.url; }
  if (!url || !/^https?:\/\//i.test(url)) throw new Error("Preset image provider returned no valid image.");
  return downloadImage(url);
}
const HELP = `
╭━━〔 🎵 AUDIO STICKER 〕━━╮

*ADD AUDIO - 3 WAYS:*
1. Reply to video with audio/voice + .addaudio
2. Reply to video with .addaudio <song name>
   e.g. .addaudio TUM TUM slowed
3. Reply to audio with video + .addaudio

1. .audiosticker
2. .audiosticker add
3. .audiosticker sticker
4. .audiosticker audio
5. .audiosticker video
6. .audiosticker extract
7. .audiosticker voice
8. .audiosticker hug
9. .audiosticker pat
10. .audiosticker slap
11. .audiosticker dance
12. .audiosticker love
13. .audiosticker happy
14. .audiosticker sad
15. .audiosticker laugh
16. .audiosticker cry
17. .audiosticker hello
18. .audiosticker bye
19. .audiosticker birthday
20. .audiosticker thankyou
21. .audiosticker sorry
22. .audiosticker funny
23. .audiosticker cat
24. .audiosticker dog
25. .audiosticker anime
26. .audiosticker meme
27. .audiosticker fire
28. .audiosticker cool
29. .audiosticker random
30. .audiosticker tts Hello there

NOTE: Sticker cannot contain sound. .addaudio sends VIDEO with sound.

Powered By FACELESS TECH
╰━━━━━━━━━━━━━━━━━━━━━━╯
`;

module.exports = {
  name: "audiosticker",
  aliases: ["addaudiosticker", "addaudio", "as", "audios"],
  desc: "30-in-1 audio and sticker tools",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const context = c || {}; args = context.args || []; from = context.from || m?.chat || m?.from; reply = context.reply || m?.reply; }
    if (!sock || !m || !from) return;
    if (!reply) reply = async text => sock.sendMessage(from, { text }, { quoted: m });

    const command = String(args[0] || "").toLowerCase();
    const text = args.slice(1).join(" ").trim();
    const context = getContext(m);
    const currentMedia = identifyMedia(m.message);
    const quotedMedia = identifyMedia(context.quotedMessage);
    const hasMedia = Boolean(currentMedia || quotedMedia);
    let sub = command;
    if (!sub && hasMedia) sub = "add";
    if (!sub) sub = "list";
    if (["help", "list", "menu"].includes(sub)) return reply(HELP);

    try {
      if (sub === "tts") { await reply("🗣️ Generating speech..."); await sendTTS(sock, from, m, text); return; }
      if (PRESETS[sub]) {
        if (!await checkFFmpeg()) return reply("❌ FFmpeg is required to create WebP stickers.");
        await reply(`⏳ Creating ${sub} sticker...`);
        const image = await getPresetImage(sub);
        const sticker = await convertImageToSticker(image);
        await sendSticker(sock, from, m, sticker);
        return;
      }
      const supported = ["add", "audiosticker", "addaudiosticker", "sticker", "audio", "extract", "voice", "video"];
      if (!supported.includes(sub)) return reply(`❌ Unknown command.\n\n${HELP}`);

      if (sub === "add" || sub === "audiosticker" || sub === "addaudiosticker") {
        if (!await checkFFmpeg()) return reply("❌ FFmpeg is not installed on this server.");
        const both = await getBothMedia(sock, m, from);
        let videoBuf = both.videoBuf;
        let audioBuf = both.audioBuf;
        let imageBuf = both.imageBuf;

        // NEW: If no attached audio but user typed song name -> download song
        // .addaudio TUM TUM  (while replying to video)
        // Note: text here is args.slice(1) - for .addaudio <song>, command="addaudio"?? 
        // In this handler, sub is first arg. So song name is in `text` if user did .audiosticker add <song>
        // But for .addaudio <song>, the loader may pass args=["addaudio","TUM"...] - handle both:
        let songQuery = text;
        // If user sent ".addaudio TUM TUM" as caption on audio/video, args = ["addaudio","TUM","TUM"] in some loaders, or args=["TUM","TUM"] in others.
        // Fallback: also check full caption
        if (!songQuery) {
          try {
            const cap = m.message?.extendedTextMessage?.text || m.message?.videoMessage?.caption || m.message?.imageMessage?.caption || m.message?.conversation || "";
            const clean = String(cap).replace(/^\./, "").replace(/^addaudio/i, "").replace(/^audiosticker/i, "").replace(/^add/i, "").trim();
            if (clean && clean.length > 2 && !clean.toLowerCase().startsWith("add")) songQuery = clean;
          } catch {}
        }

        if (!audioBuf && songQuery && (videoBuf || imageBuf)) {
          await reply(`🔎 Searching song: *${songQuery}*...\n⏳ Downloading audio...`);
          const song = await downloadSongByName(songQuery);
          audioBuf = song.buffer;
          await reply(`🎵 Found: *${song.title}*\n👤 ${song.author}\n⏳ Merging into video...`);
        }

        if (videoBuf && audioBuf) {
          await reply("⏳ Merging your audio into video...");
          const merged = await mergeAudioIntoVideo(videoBuf, audioBuf);
          await sock.sendMessage(from, { video: merged, mimetype: "video/mp4", caption: "🎵 *Audio Added*\n\n✅ Video + Your Audio merged\n© FACELESS X MD" }, { quoted: m });
          return reply("✅ Done! Video with your audio sent above.");
        }
        if (imageBuf && audioBuf) {
          await reply("⏳ Making video from image + audio...");
          const merged = await imagePlusAudioToVideo(imageBuf, audioBuf);
          await sock.sendMessage(from, { video: merged, mimetype: "video/mp4", caption: "🎵 *Audio Added to Image*\n© FACELESS X MD" }, { quoted: m });
          return reply("✅ Done! Image + Audio video sent.");
        }
        if (videoBuf && !audioBuf) {
          await reply("⏳ No new audio found - creating sticker + extracting original audio...");
          const sticker = await convertVideoToSticker(videoBuf);
          const audio = await extractAudio(videoBuf, true);
          await sendSticker(sock, from, m, sticker);
          await sock.sendMessage(from, { audio, mimetype: "audio/ogg; codecs=opus", ptt: true }, { quoted: m });
          return reply("✅ Animated sticker + voice audio sent!\n\n💡 To ADD your own audio:\n• Reply video with audio + `.addaudio`\n• Or reply video with `.addaudio TUM TUM`");
        }
        if (imageBuf && !audioBuf) {
          await reply("⏳ Converting image to sticker...");
          const sticker = await convertImageToSticker(imageBuf);
          await sendSticker(sock, from, m, sticker);
          return reply("ℹ️ Image converted to sticker. Images do not contain audio.\n\nTo add audio: Reply to image with audio + `.addaudio`");
        }
        if (audioBuf && !videoBuf && !imageBuf) {
          return reply("❌ Send video first.\n\n1. Send short video\n2. Reply to video with audio + `.addaudio`\nOr: Reply to video with `.addaudio <song name>`");
        }
        return reply("❌ Send or reply to a video + audio.\n\n1. Send short video\n2. Reply to video with audio/voice + caption `.addaudio`\n3. Or reply to video with `.addaudio <song name>`")
