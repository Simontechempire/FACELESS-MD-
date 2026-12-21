"use strict";
// FACELESS X MD - SHAZAM FIXED v3 - YouTube Bot-Check Bypass
// Download: yt-dlp (android) -> ytdl-core -> Cobalt API
// Sends full details: title, artist, thumbnail, duration, views

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_MEDIA_SIZE = 25 * 1024 * 1024;
const HEADERS = { "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept":"*/*" };

function cleanName(v){ return String(v||"Unknown").replace(/[<>:"/\\|?*\x00-\x1F]/g,"").replace(/\s+/g," ").trim().slice(0,100); }
function fmtDuration(sec){
  if(!sec) return "Unknown";
  sec = Number(sec);
  const m = Math.floor(sec/60), s = Math.floor(sec%60);
  return `${m}:${String(s).padStart(2,"0")}`;
}
function fmtViews(v){
  if(!v) return "Unknown";
  if(v>=1000000) return (v/1000000).toFixed(1)+"M";
  if(v>=1000) return (v/1000).toFixed(1)+"K";
  return String(v);
}
function getMessageContent(message){
  let cur = message;
  while(cur){
    if(cur.ephemeralMessage?.message){ cur=cur.ephemeralMessage.message; continue; }
    if(cur.viewOnceMessage?.message){ cur=cur.viewOnceMessage.message; continue; }
    if(cur.viewOnceMessageV2?.message){ cur=cur.viewOnceMessageV2.message; continue; }
    if(cur.documentWithCaptionMessage?.message){ cur=cur.documentWithCaptionMessage.message; continue; }
    break;
  }
  return cur||{};
}
function getContext(m){
  const msg = getMessageContent(m?.message);
  for(const t of Object.keys(msg)){ if(msg[t]?.contextInfo) return msg[t].contextInfo; }
  return {};
}
function getMediaType(msg){
  if(msg.audioMessage) return "audio";
  if(msg.videoMessage) return "video";
  if(msg.documentMessage){
    const mime = msg.documentMessage.mimetype||"";
    if(mime.startsWith("audio/")) return "audio";
    if(mime.startsWith("video/")) return "video";
  }
  if(msg.stickerMessage) return "sticker";
  return null;
}

async function getMedia(sock,m,from){
  const cur = getMessageContent(m?.message);
  const curType = getMediaType(cur);
  let target=m, type=curType;
  if(!curType){
    const ctx = getContext(m);
    const quoted = getMessageContent(ctx.quotedMessage);
    const qType = getMediaType(quoted);
    if(!qType) return null;
    target = { key:{ remoteJid:from, id:ctx.stanzaId, participant:ctx.participant, fromMe:false }, message: ctx.quotedMessage };
    type = qType;
  }
  const buf = await sock.downloadMediaMessage(target, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
  const data = Buffer.from(buf);
  if(!data.length) throw new Error("Downloaded media is empty.");
  if(data.length > MAX_MEDIA_SIZE) throw new Error("Media too large. Max 25 MB - send shorter clip.");
  return { buffer:data, type };
}

async function fetchJSON(url, timeout=25000){
  const r = await axios.get(url, { timeout, headers:HEADERS, maxContentLength:10*1024*1024 });
  return r.data;
}
async function fetchBuffer(url, timeout=60000){
  const r = await axios.get(url, { responseType:"arraybuffer", timeout, headers:HEADERS, maxContentLength:85*1024*1024 });
  return Buffer.from(r.data);
}

async function uploadCatbox(buffer, filename){
  if(typeof FormData==="undefined" || typeof Blob==="undefined") throw new Error("Node 20+ required");
  const form = new FormData();
  form.append("reqtype","fileupload");
  form.append("fileToUpload", new Blob([buffer]), filename);
  const res = await fetch("https://catbox.moe/user/api.php", { method:"POST", body:form, signal:AbortSignal.timeout(90000), headers:{"User-Agent":HEADERS["User-Agent"]} });
  if(!res.ok) throw new Error(`Catbox upload failed: HTTP ${res.status}`);
  const result = (await res.text()).trim();
  if(!/^https:\/\/files\.catbox\.moe\//i.test(result)) throw new Error("Catbox did not return valid URL");
  return result;
}

function extractSong(data){
  if(!data) return null;
  const cands = [data, data.result, data.data, data.track, data.song, data.result?.track, data.data?.track, data.data?.result, data.result?.data].filter(Boolean);
  for(const item of cands){
    const track = item.track || item;
    const title = track.title || track.song || track.name || track.trackName;
    const artist = track.artist || track.author || track.subtitle || track.artistName || track.artists?.[0]?.name || "";
    if(!title || typeof title!=="string") continue;
    const images = track.images || track.image || {};
    const cover = track.cover || track.thumbnail || track.picture || images.coverart || images.background || (typeof images==="string"?images:null);
    return { title:title.trim(), artist: typeof artist==="string"?artist.trim():"", cover: typeof cover==="string"?cover:null, album: track.album?.title || track.album || "", url: track.url || track.share?.href || null };
  }
  return null;
}

async function recognizeSong(mediaUrl){
  const providers = [
    { name:"Vreden", url:`https://api.vreden.my.id/api/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"DavidCyril", url:`https://api.davidcyriltech.my.id/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"NekoLabs", url:`https://api.nekolabs.my.id/downloader/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"GiftedTech", url:`https://api.giftedtech.web.id/api/search/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"Akuari", url:`https://api.akuari.my.id/downloader/shazam?url=${encodeURIComponent(mediaUrl)}` },
  ];
  for(const p of providers){
    try{
      const res = await fetchJSON(p.url, 30000);
      const song = extractSong(res);
      if(song){ console.log(`[SHAZAM] Recognized by ${p.name}`); return song; }
    }catch(e){ console.log(`[SHAZAM] ${p.name} failed:`, e.message); }
  }
  return null;
}

async function searchVideo(query){
  const res = await yts(query);
  const v = res.videos?.[0];
  if(!v) return null;
  return { title:v.title, author:v.author?.name||"Unknown", url:v.url, videoId:v.videoId, thumbnail:v.thumbnail, duration:v.timestamp||fmtDuration(v.seconds), seconds:v.seconds, views: fmtViews(v.views), viewsRaw:v.views, ago:v.ago };
}

// ===== FIXED DOWNLOAD - 3 LAYERS =====
// Layer 1: yt-dlp with android client (bypasses bot check)
// Layer 2: @distube/ytdl-core
// Layer 3: Cobalt API
async function downloadWithYtdlp(url, isAudio){
  const tmp = path.join(os.tmpdir(), `faceless_shazam_${Date.now()}_${Math.random().toString(36).slice(2)}.${isAudio?"m4a":"mp4"}`);
  // FIXED: android client + impersonate + no check cert - bypasses "Sign in to confirm you're not a bot"
  await ytdlp(url, {
    output: tmp,
    format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true,
    quiet: true,
    noWarnings: true,
    noCheckCertificates: true,
    // KEY: Use android + web clients, not default web only
    extractorArgs: "youtube:player_client=android,web",
    userAgent: "com.google.android.youtube/19.09.37 (Linux; U; Android 11; en_US)",
    addHeader: ["referer:https://www.youtube.com/", "origin:https://www.youtube.com"],
    retries: 2,
    fragmentRetries: 2,
  });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  return buf;
}

async function downloadWithYtdlCore(url, isAudio){
  // Lazy require so bot still starts even if package missing
  let ytdl;
  try{ ytdl = require("@distube/ytdl-core"); }catch{ ytdl = require("ytdl-core"); }
  const chunks = [];
  const stream = ytdl(url, {
    filter: isAudio ? "audioonly" : "videoandaudio",
    quality: isAudio ? "highestaudio" : "highest",
    highWaterMark: 1 << 25,
    // Android client options - bypasses bot check
    requestOptions: { headers: { "User-Agent": "com.google.android.youtube/19.09.37 (Linux; U; Android 11; en_US)" } }
  });
  for await (const c of stream) chunks.push(c);
  const buf = Buffer.concat(chunks);
  if(!buf.length) throw new Error("ytdl-core returned empty");
  return buf;
}

async function downloadWithCobalt(url, isAudio){
  // Cobalt API - downloads from YouTube server-side, no bot check on Render IP
  const res = await axios.post("https://api.cobalt.tools/api/json", {
    url,
    vCodec: "h264",
    vQuality: "720",
    aFormat: isAudio ? "mp3" : "mp4",
    isAudioOnly: !!isAudio,
    isNoTTWatermark: true,
    dubLang: false,
    disableMetadata: false,
  }, { timeout: 60000, headers: { "Accept":"application/json", "Content-Type":"application/json" } });
  const data = res.data;
  if(data?.status === "error") throw new Error(data?.text || "Cobalt error");
  const dlUrl = data?.url;
  if(!dlUrl) throw new Error("Cobalt returned no URL");
  const buf = await fetchBuffer(dlUrl, 90000);
  if(!buf.length) throw new Error("Cobalt download empty");
  return buf;
}

async function downloadSmart(url, isAudio){
  const errors = [];
  // 1. yt-dlp android
  try{
    console.log(`[DOWNLOAD] Trying yt-dlp android (${isAudio?"audio":"video"})...`);
    return await downloadWithYtdlp(url, isAudio);
  }catch(e){ console.log("[DOWNLOAD] yt-dlp failed:", e.message.slice(0,200)); errors.push("yt-dlp: "+e.message.slice(0,120)); }
  // 2. ytdl-core
  try{
    console.log(`[DOWNLOAD] Trying ytdl-core...`);
    return await downloadWithYtdlCore(url, isAudio);
  }catch(e){ console.log("[DOWNLOAD] ytdl-core failed:", e.message.slice(0,200)); errors.push("ytdl-core: "+e.message.slice(0,120)); }
  // 3. Cobalt
  try{
    console.log(`[DOWNLOAD] Trying Cobalt...`);
    return await downloadWithCobalt(url, isAudio);
  }catch(e){ console.log("[DOWNLOAD] Cobalt failed:", e.message.slice(0,200)); errors.push("Cobalt: "+e.message.slice(0,120)); }
  throw new Error(errors.join(" | "));
}

async function sendSong(sock, from, m, song){
  const fullName = `${song.title} ${song.artist}`.trim();
  // 1. Send FULL DETAILS first - even if download fails, user sees details
  const found = await searchVideo(fullName);
  if(!found){
    await sock.sendMessage(from, { text:`🎵 *SONG IDENTIFIED*\n\n🎶 Title: *${song.title}*\n👤 Artist: *${song.artist||"Unknown"}*\n${song.album?`💿 Album: *${song.album}*\n`:""}${song.url?`🔗 Shazam: ${song.url}\n`:""}` }, {quoted:m});
    return sock.sendMessage(from, { text:"⚠️ Song identified, but no downloadable video found." }, {quoted:m});
  }

  // 2. Full details with thumbnail
  const details = `🎵 *SONG IDENTIFIED*\n\n` +
    `🎶 Title: *${found.title}*\n` +
    `👤 Artist / Channel: *${found.author}*\n` +
    `⏱️ Duration: *${found.duration}*\n` +
    `👁️ Views: *${found.views}*\n` +
    `📅 Uploaded: *${found.ago||"Unknown"}*\n` +
    `🔗 Link: ${found.url}\n\n` +
    `⏳ Downloading Audio + Video...`;

  try{
    if(found.thumbnail){
      const thumb = await fetchBuffer(found.thumbnail, 30000);
      await sock.sendMessage(from, { image: thumb, caption: details }, {quoted:m});
    } else {
      await sock.sendMessage(from, { text: details }, {quoted:m});
    }
  }catch{
    await sock.sendMessage(from, { text: details }, {quoted:m});
  }

  // 3. Download Audio + Video with fallback
  let audioSent=false, videoSent=false, lastErr="";
  try{
    const audio = await downloadSmart(found.url, true);
    if(audio.length>1000){
      await sock.sendMessage(from, { audio, mimetype:"audio/mp4", fileName:`${cleanName(song.title)}.m4a` }, {quoted:m});
      audioSent=true;
    }
  }catch(e){ lastErr = e.message; console.log("[SHAZAM AUDIO]", e.message); }
  try{
    const video = await downloadSmart(found.url, false);
    if(video.length>1000 && video.length < 64*1024*1024){
      await sock.sendMessage(from, { video, mimetype:"video/mp4", caption:`🎬 *${found.title}*\n👤 ${found.author}\n⏱️ ${found.duration} | 👁️ ${found.views}` }, {quoted:m});
      videoSent=true;
    }
  }catch(e){ lastErr = e.message; console.log("[SHAZAM VIDEO]", e.message); }

  if(!audioSent && !videoSent){
    return sock.sendMessage(from, { text:`⚠️ Song identified, but download failed.\n\n🔗 Try link directly:\n${found.url}\n\nOr try .play ${fullName}` }, {quoted:m});
  }
  return sock.sendMessage(from, { text:`✅ *FINISHED*\n\n🎵 ${found.title}\n👤 ${found.author}\n⏱️ ${found.duration} | 👁️ ${found.views}\n\nAudio: ${audioSent?"✅ Sent":"❌ Unavailable"}\nVideo: ${videoSent?"✅ Sent":"❌ Unavailable"}` }, {quoted:m});
}

module.exports = {
  name: "shazam",
  aliases: ["findsong","whatsong","musicfind"],
  desc: "Identify music from audio or video - FIXED",
  category: "Music",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a && a.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; reply=ctx.reply||m?.reply; }
    if(!sock||!m||!from) return;
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});

    const query = args.join(" ").trim();
    const message = getMessageContent(m.message);
    const context = getContext(m);

    try{
      // Text search mode
      if(query && !context.quotedMessage && !getMediaType(message)){
        await reply(`🔎 Searching for: ${query}`);
        const found = await searchVideo(query);
        if(!found) return reply("❌ No matching song found.");
        return sendSong(sock,from,m,{ title:found.title, artist:found.author, cover:found.thumbnail });
      }
      // Audio/video recognition
      const type = getMediaType(message);
      if(type==="sticker") return reply("❌ Stickers no get audio.\n\nReply to audio / voice note / video instead.");
      await reply("🎧 Downloading media for recognition...");
      const media = await getMedia(sock,m,from);
      if(!media) return reply("❌ Send or reply to audio / voice note / video with .shazam\n\nOr search by name:\n.shazam Asake");
      if(media.type==="sticker") return reply("❌ Sticker cannot be used.");
      await reply("⏳ Uploading audio for recognition...");
      const ext = media.type==="video" ? "mp4" : "audio";
      const mediaUrl = await uploadCatbox(media.buffer, `faceless-shazam.${ext}`);
      await reply("🎧 Listening... Identifying song.");
      const song = await recognizeSong(mediaUrl);
      if(!song) return reply("❌ *Song not identified.*\n\nTry clearer recording, music louder, or use:\n.shazam Song Name");
      return await sendSong(sock,from,m,song);
    }catch(e){
      console.error("[SHAZAM ERROR]", e);
      return reply(`❌ *Shazam error*\n\n${String(e.message||e).slice(0,300)}\n\nTry again with shorter clip.`);
    }
  }
};
