"use strict";
// FACELESS X MD - PLAY MUSIC - FIXED v2
// FIXED:
// 1. Search with yt-search (not yt-dlp search - yt-dlp search is blocked on Render)
// 2. Download: yt-dlp android client -> ytdl-core -> Cobalt API (3 fallbacks)
// 3. Sends full details + thumbnail + audio, no more "Sign in to confirm you're not a bot"

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");
const ytdl = require("@distube/ytdl-core");

const MAX_SIZE = 80 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";

function safeTitle(v){ return String(v||"faceless-audio").replace(/[\\/:*?"<>|]/g,"").replace(/\s+/g," ").trim().slice(0,70)||"faceless-audio"; }
function duration(s){ if(!Number.isFinite(Number(s))) return "UNKNOWN"; const n=Math.floor(Number(s)); const h=Math.floor(n/3600); const m=Math.floor((n%3600)/60); const sec=n%60; return h?`${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`:`${m}:${String(sec).padStart(2,"0")}`; }
function getMime(ext){
  const e=String(ext||"m4a").toLowerCase();
  const t={mp3:"audio/mpeg",m4a:"audio/mp4",mp4:"audio/mp4",webm:"audio/webm",opus:"audio/ogg; codecs=opus",ogg:"audio/ogg",aac:"audio/aac",flac:"audio/flac",wav:"audio/wav"};
  return t[e]||"audio/mp4";
}

// ===== FIXED SEARCH - yt-search, no yt-dlp =====
async function ytSearch(query){
  const res = await yts(query);
  const v = res.videos?.[0];
  if(!v) return null;
  return {
    id: v.videoId,
    title: v.title || "Unknown title",
    url: v.url || `https://www.youtube.com/watch?v=${v.videoId}`,
    author: v.author?.name || "Unknown",
    duration: v.duration?.timestamp || duration(v.duration?.seconds),
    views: Number(v.views || 0),
    thumbnail: v.thumbnail || null
  };
}

// ===== DOWNLOAD FALLBACK 1: yt-dlp with android client (bypasses bot check) =====
async function downloadYtdlpAndroid(videoUrl){
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "faceless-play-"));
  try{
    const outTpl = path.join(tmpDir, "audio.%(ext)s");
    await ytdlp(videoUrl, {
      noWarnings: true, noPlaylist: true, noPart: true,
      format: "bestaudio[ext=m4a]/bestaudio/best",
      output: outTpl,
      // FIXED: android client bypasses "Sign in to confirm you're not a bot"
      extractorArgs: "youtube:player_client=android,ios,web",
      noCheckCertificates: true,
      addHeader: ["User-Agent:Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"],
      retries: 2,
    });
    const files = await fs.promises.readdir(tmpDir);
    const filename = files.find(f=>f.startsWith("audio.") && !f.endsWith(".part"));
    if(!filename) throw new Error("yt-dlp produced no file");
    const filePath = path.join(tmpDir, filename);
    const stat = await fs.promises.stat(filePath);
    if(!stat.size) throw new Error("Downloaded audio is empty");
    if(stat.size > MAX_SIZE) throw new Error("Audio exceeds 80 MB");
    const ext = path.extname(filename).slice(1)||"m4a";
    const buffer = await fs.promises.readFile(filePath);
    return { buffer, extension: ext, mimetype: getMime(ext) };
  } finally {
    await fs.promises.rm(tmpDir, { recursive:true, force:true }).catch(()=>{});
  }
}

// ===== DOWNLOAD FALLBACK 2: ytdl-core =====
async function downloadYtdlCore(videoUrl){
  const info = await ytdl.getInfo(videoUrl, { requestOptions: { headers: { "User-Agent": UA } } });
  const format = ytdl.chooseFormat(info.formats, { quality: "highestaudio", filter: "audioonly" });
  if(!format?.url) throw new Error("No audio format from ytdl-core");
  const r = await axios.get(format.url, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": UA }, maxContentLength: MAX_SIZE });
  const buffer = Buffer.from(r.data);
  if(!buffer.length) throw new Error("ytdl-core returned empty");
  const ext = (format.container || "m4a").split(";")[0];
  return { buffer, extension: ext, mimetype: getMime(ext) };
}

// ===== DOWNLOAD FALLBACK 3: Cobalt API (no YouTube IP block) =====
async function downloadCobalt(videoUrl){
  const r = await axios.post("https://api.cobalt.tools/api/json", { url: videoUrl, isAudioOnly: true, aFormat: "mp3" }, { timeout: 60000, headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": UA } });
  const url = r.data?.url;
  if(!url) throw new Error("Cobalt returned no URL: " + JSON.stringify(r.data).slice(0,200));
  const file = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": UA }, maxContentLength: MAX_SIZE });
  const buffer = Buffer.from(file.data);
  if(!buffer.length) throw new Error("Cobalt returned empty file");
  return { buffer, extension: "mp3", mimetype: "audio/mpeg" };
}

async function downloadAudio(videoUrl){
  const errors = [];
  // 1. yt-dlp android
  try { return await downloadYtdlpAndroid(videoUrl); }
  catch(e){ console.log("[PLAY] yt-dlp android failed:", e.message.slice(0,200)); errors.push("yt-dlp: "+e.message.slice(0,100)); }
  // 2. ytdl-core
  try { return await downloadYtdlCore(videoUrl); }
  catch(e){ console.log("[PLAY] ytdl-core failed:", e.message.slice(0,200)); errors.push("ytdl-core: "+e.message.slice(0,100)); }
  // 3. Cobalt
  try { return await downloadCobalt(videoUrl); }
  catch(e){ console.log("[PLAY] Cobalt failed:", e.message.slice(0,200)); errors.push("Cobalt: "+e.message.slice(0,100)); }
  throw new Error("All download methods failed. YouTube blocked this server IP. Try again in 5 mins. [" + errors.join(" | ") + "]");
}

async function getThumbnail(url){
  if(!url) return null;
  try{
    const r = await axios.get(url, { responseType:"arraybuffer", timeout:20000, maxContentLength:5*1024*1024, headers:{"User-Agent": UA} });
    if(!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  }catch{ return null; }
}

module.exports = {
  name: "play",
  aliases: ["music"],
  desc: "Search and download audio - fixed, 3 fallbacks",
  category: "Download",
  execute: async (a,b,c) => {
    let sock,m,args,ctx;
    if(a && a.sock){ sock=a.sock; m=a.m; args=a.args||[]; ctx=a; }
    else { sock=a; m=b; args=Array.isArray(c?.args)?c.args:Array.isArray(c)?c:[]; ctx=c||{}; }
    const chatId = ctx?.from || m?.key?.remoteJid || m?.chat || m?.from;
    if(!sock||!chatId) return;
    const quoted = m?.key ? {quoted:m} : {};
    const prefix = ctx?.prefix || ".";
    const reply = async text => {
      if(typeof ctx?.reply==="function") return ctx.reply(text);
      if(typeof m?.reply==="function") return m.reply(text);
      return sock.sendMessage(chatId,{text},quoted);
    };
    const query = args.join(" ").trim();
    if(!query) return reply(`ᴜsᴀɢᴇ: ${prefix}play song name`);

    try{
      await sock.sendMessage(chatId,{react:{text:"🎵",key:m.key}}).catch(()=>{});
      await reply("🔎 Searching for your music...");
      const video = await ytSearch(query);
      if(!video) return reply("❌ No matching video was found.");

      const title = safeTitle(video.title);
      const artist = video.author || "UNKNOWN";
      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n`+
        `*║╭───────────────◆*\n`+
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ*\n`+
        `*║╰───────────────◆*\n`+
        `*╚════════════════❒*\n`+
        `*╔══════════════════❒*\n`+
        `*┣◆ ᴛɪᴛʟᴇ:* ${video.title}\n`+
        `*┣◆ ᴀʀᴛɪsᴛ:* ${artist}\n`+
        `*┣◆ ᴄʜᴀɴɴᴇʟ:* ${artist}\n`+
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${video.duration}\n`+
        `*┣◆ ᴠɪᴇᴡs:* ${video.views.toLocaleString()}\n`+
        `*┣◆ ʟɪɴᴋ:* ${video.url}\n`+
        `*┣◆ ʙᴏᴛ ɴᴀᴍᴇ:* 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐗 𝐌𝐃\n`+
        `*┣◆ ᴅᴀᴛᴇ:* ${new Date().toLocaleDateString()}\n`+
        `*╚══════════════════❒*\n`+
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless*`;

      const thumbnail = await getThumbnail(video.thumbnail);
      if(thumbnail) await sock.sendMessage(chatId,{image:thumbnail,caption},quoted);
      else await sock.sendMessage(chatId,{text:caption},quoted);

      await reply("⏳ Downloading audio...");
      const audio = await downloadAudio(video.url);
      await sock.sendMessage(chatId,{audio:audio.buffer,mimetype:audio.mimetype,fileName:`${title}.${audio.extension}`,ptt:false},quoted);
      await sock.sendMessage(chatId,{react:{text:"✅",key:m.key}}).catch(()=>{});
      console.log("[FACELESS PLAY] Done:", title);
    }catch(error){
      console.error("[FACELESS PLAY ERROR]", error?.stack||error);
      return reply(`❌ ᴘʟᴀʏ ᴇʀʀᴏʀ\n${String(error?.message||"Unknown").slice(0,350)}`);
    }
  }
};
