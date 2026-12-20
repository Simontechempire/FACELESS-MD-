"use strict";
// FACELESS X MD - PLAY MUSIC - FIXED
// Uses yt-dlp-exec (npm) not system yt-dlp binary. No API key.

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");

const MAX_SIZE = 80 * 1024 * 1024;

function safeTitle(v){ return String(v||"faceless-audio").replace(/[\\/:*?"<>|]/g,"").replace(/\s+/g," ").trim().slice(0,70)||"faceless-audio"; }
function duration(s){ if(!Number.isFinite(Number(s))) return "UNKNOWN"; const n=Math.floor(Number(s)); const h=Math.floor(n/3600); const m=Math.floor((n%3600)/60); const sec=n%60; return h?`${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`:`${m}:${String(sec).padStart(2,"0")}`; }
function getMime(ext){
  const e=ext.toLowerCase();
  const t={mp3:"audio/mpeg",m4a:"audio/mp4",mp4:"audio/mp4",webm:"audio/webm",opus:"audio/ogg; codecs=opus",ogg:"audio/ogg",aac:"audio/aac",flac:"audio/flac",wav:"audio/wav"};
  return t[e]||"audio/mp4";
}

async function ytSearch(query){
  // yt-dlp-exec search - no shell, no injection
  const out = await ytdlp(`ytsearch1:${query}`, {
    dumpSingleJson: true, flatPlaylist: true, noWarnings: true, noPlaylist: true,
  });
  const entry = out.entries?.find(x=>x && x.id);
  if(!entry) return null;
  return {
    id: entry.id,
    title: entry.title || "Unknown title",
    url: entry.webpage_url || `https://www.youtube.com/watch?v=${entry.id}`,
    author: entry.uploader || entry.channel || "Unknown",
    duration: duration(entry.duration),
    views: Number(entry.view_count||0),
    thumbnail: entry.thumbnail || entry.thumbnails?.[entry.thumbnails.length-1]?.url || null
  };
}

async function downloadAudio(videoUrl){
  const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "faceless-play-"));
  try{
    const outTpl = path.join(tmpDir, "audio.%(ext)s");
    await ytdlp(videoUrl, {
      noWarnings: true, noPlaylist: true, noPart: true,
      format: "bestaudio[ext=m4a]/bestaudio/best",
      output: outTpl,
    });
    const files = await fs.promises.readdir(tmpDir);
    const filename = files.find(f=>f.startsWith("audio.") && !f.endsWith(".part"));
    if(!filename) throw new Error("yt-dlp did not produce audio file");
    const filePath = path.join(tmpDir, filename);
    const stat = await fs.promises.stat(filePath);
    if(!stat.size) throw new Error("Downloaded audio is empty");
    if(stat.size > MAX_SIZE) throw new Error("Audio exceeds 80 MB WhatsApp limit");
    const ext = path.extname(filename).slice(1)||"m4a";
    const buffer = await fs.promises.readFile(filePath);
    return { buffer, extension: ext, mimetype: getMime(ext) };
  } finally {
    await fs.promises.rm(tmpDir, { recursive:true, force:true }).catch(()=>{});
  }
}

async function getThumbnail(url){
  if(!url) return null;
  try{
    const r = await axios.get(url, { responseType:"arraybuffer", timeout:20000, maxContentLength:5*1024*1024, headers:{"User-Agent":"Mozilla/5.0"} });
    if(!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  }catch{ return null; }
}

module.exports = {
  name: "play",
  aliases: ["music"],
  desc: "Search and download audio - fixed",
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
      return reply(`❌ ᴘʟᴀʏ ᴇʀʀᴏʀ\n${String(error?.message||"Unknown").slice(0,250)}`);
    }
  }
};
