"use strict";
// Commands/shazam.js - FACELESS X MD - SHAZAM FIXED v5 - FULL AUDIO
// FIX: Catbox via form-data (not Blob), upload as .mp3, new Shazam APIs
// FIX: No Deezer preview - full audio only like play.js

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const FormData = require("form-data");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_MEDIA_SIZE = 25 * 1024 * 1024;
const MAX_SIZE = 80 * 1024 * 1024;
const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept": "*/*" };

function cleanName(v){ return String(v||"Unknown").replace(/[<>:"/\\|?*\x00-\x1F]/g,"").replace(/\s+/g," ").trim().slice(0,100); }
function fmtDuration(sec){ if(!sec) return "Unknown"; sec=Number(sec); const m=Math.floor(sec/60), s=Math.floor(sec%60); return `${m}:${String(s).padStart(2,"0")}`; }
function fmtViews(v){ if(!v) return "Unknown"; if(v>=1000000) return (v/1000000).toFixed(1)+"M"; if(v>=1000) return (v/1000).toFixed(1)+"K"; return String(v); }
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
  if(data.length > MAX_MEDIA_SIZE) throw new Error("Media too large. Max 25 MB - send shorter clip (10-20 sec is best).");
  return { buffer:data, type };
}
async function fetchJSON(url, timeout=30000){
  const r = await axios.get(url, { timeout, headers:HEADERS, maxContentLength:10*1024*1024 });
  return r.data;
}
async function fetchBuffer(url, timeout=60000){
  const r = await axios.get(url, { responseType:"arraybuffer", timeout, headers:HEADERS, maxContentLength:85*1024*1024 });
  return Buffer.from(r.data);
}

// ===== FIXED UPLOAD - form-data, .mp3, 3 mirrors =====
async function uploadFile(buffer, filename){
  const uploaders = [
    async () => {
      const form = new FormData();
      form.append("reqtype", "fileupload");
      form.append("fileToUpload", buffer, { filename, contentType: "audio/mpeg" });
      const res = await axios.post("https://catbox.moe/user/api.php", form, { headers: form.getHeaders(), timeout: 90000, maxContentLength: 30*1024*1024 });
      const url = String(res.data||"").trim();
      if(!/^https:\/\/files\.catbox\.moe\//i.test(url)) throw new Error("Catbox bad reply: "+url.slice(0,80));
      return url;
    },
    async () => {
      const form = new FormData();
      form.append("file", buffer, { filename, contentType: "audio/mpeg" });
      const res = await axios.post("https://tmpfiles.org/api/v1/upload", form, { headers: form.getHeaders(), timeout: 90000 });
      const url = res.data?.data?.url;
      if(!url) throw new Error("tmpfiles no url");
      return url.replace("https://tmpfiles.org/", "https://tmpfiles.org/dl/");
    },
    async () => {
      const form = new FormData();
      form.append("file", buffer, { filename });
      const res = await axios.post("https://0x0.st", form, { headers: form.getHeaders(), timeout: 90000 });
      const url = String(res.data||"").trim();
      if(!url.startsWith("http")) throw new Error("0x0.st failed");
      return url;
    }
  ];
  for(const fn of uploaders){
    try{ const u = await fn(); console.log("[SHAZAM UPLOAD OK]", u); return u; }catch(e){ console.log("[SHAZAM UPLOAD FAIL]", e.message.slice(0,100)); }
  }
  throw new Error("All uploads failed - try again");
}

function extractSong(data){
  if(!data) return null;
  const cands = [data, data.result, data.data, data.track, data.song, data.result?.track, data.data?.track, data.data?.result, data.result?.data].filter(Boolean);
  for(const item of cands){
    const track = item.track || item;
    const title = track.title || track.song || track.name || track.trackName;
    // AudD format: title + artist separate
    const artist = track.artist || track.author || track.subtitle || track.artistName || track.artists?.[0]?.name || item.artist || "";
    if(!title || typeof title!=="string") continue;
    if(title.toLowerCase().includes("not found") || title.toLowerCase().includes("no result")) continue;
    const images = track.images || track.image || {};
    const cover = track.cover || track.thumbnail || track.picture || images.coverart || images.background || (typeof images==="string"?images:null);
    return { title:title.trim(), artist: typeof artist==="string"?artist.trim():"", cover: typeof cover==="string"?cover:null, album: track.album?.title || track.album || "", url: track.url || track.share?.href || track.songLink || null };
  }
  return null;
}

// ===== FIXED RECOGNITION - New working APIs =====
async function recognizeSong(mediaUrl){
  const providers = [
    { name:"Siputzx", url:`https://api.siputzx.my.id/api/tools/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"Ryzendesu", url:`https://api.ryzendesu.vip/api/tools/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"Vreden", url:`https://api.vreden.my.id/api/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"DavidCyril", url:`https://api.davidcyriltech.my.id/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"NekoLabs", url:`https://api.nekolabs.my.id/downloader/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"GiftedTech", url:`https://api.giftedtech.web.id/api/search/shazam?url=${encodeURIComponent(mediaUrl)}` },
    { name:"Akuari", url:`https://api.akuari.my.id/downloader/shazam?url=${encodeURIComponent(mediaUrl)}` },
  ];
  for(const p of providers){
    try{
      console.log(`[SHAZAM] Trying ${p.name}...`);
      const res = await fetchJSON(p.url, 30000);
      const song = extractSong(res);
      if(song){ console.log(`[SHAZAM] Recognized by ${p.name}: ${song.title}`); return song; }
      console.log(`[SHAZAM] ${p.name} no result`);
    }catch(e){ console.log(`[SHAZAM] ${p.name} failed:`, e.message.slice(0,120)); }
  }
  return null;
}

async function searchVideo(query){
  const res = await yts(query);
  const v = res.videos?.[0];
  if(!v) return null;
  return { title:v.title, author:v.author?.name||"Unknown", url:v.url, videoId:v.videoId, thumbnail:v.thumbnail, duration:v.timestamp||fmtDuration(v.seconds), seconds:v.seconds, views: fmtViews(v.views), viewsRaw:v.views, ago:v.ago };
}

// ===== DOWNLOAD FULL - Same as play.js v4, NO DEEZER =====
const PIPED = ["https://piped.video","https://pipedapi.kavin.rocks","https://pipedapi-libre.kavin.rocks","https://pipedapi.adminforge.de","https://pipedapi.leptons.xyz","https://pipedapi.drgns.space"];
const INVIDIOUS = ["https://inv.nadeko.net","https://invidious.privacyredirect.com","https://iv.datura.network","https://invidious.jing.rocks"];

async function downloadPiped(videoId, isAudio){
  for(const base of PIPED){
    try{
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout:15000, headers:HEADERS });
      if(isAudio){
        const streams = r.data?.audioStreams||[];
        if(!streams.length) continue;
        streams.sort((a,b)=>(b.bitrate||0)-(a.bitrate||0));
        const buf = await fetchBuffer(streams[0].url, 90000);
        if(buf.length > 400*1024) return buf;
      } else {
        const streams = r.data?.videoStreams||[];
        let s = streams.find(x=>x.mimeType?.includes("mp4") && x.quality?.includes("720p")) || streams.find(x=>x.mimeType?.includes("mp4"));
        if(!s) continue;
        const buf = await fetchBuffer(s.url, 90000);
        if(buf.length>1000 && buf.length < 64*1024*1024) return buf;
      }
    }catch(e){ console.log("[SHAZAM PIPED FAIL]", base, e.message.slice(0,80)); continue; }
  }
  throw new Error("Piped failed");
}
async function downloadInvidious(videoId){
  for(const base of INVIDIOUS){
    try{
      const r = await axios.get(`${base}/api/v1/videos/${videoId}`, { timeout:15000, headers:HEADERS });
      const audios = (r.data?.adaptiveFormats||[]).filter(f=>f.type?.startsWith("audio/"));
      if(!audios.length) continue;
      audios.sort((a,b)=>(b.bitrate||0)-(a.bitrate||0));
      const buf = await fetchBuffer(audios[0].url, 90000);
      if(buf.length > 400*1024) return buf;
    }catch(e){ console.log("[SHAZAM INVIDIOUS FAIL]", base, e.message.slice(0,80)); }
  }
  throw new Error("Invidious failed");
}
async function downloadSoundCloud(query){
  const r = await axios.get(`https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`, { headers:HEADERS, timeout:15000 });
  const match = r.data.match(/soundcloud\.com\/[^"]+\/[^"\/\s]+/g);
  if(!match) throw new Error("No SoundCloud result");
  const url = "https://" + match.find(u=>!u.includes("/search") && !u.includes("/tags"));
  if(!url) throw new Error("No SC url");
  const tmp = path.join(os.tmpdir(), `faceless_sc_${Date.now()}.mp3`);
  await ytdlp(url, { output: tmp, format:"bestaudio/best", noPlaylist:true, quiet:true, noWarnings:true });
  if(!fs.existsSync(tmp)) throw new Error("SC no file");
  const buf = fs.readFileSync(tmp); try{fs.unlinkSync(tmp);}catch{}
  if(buf.length < 400*1024) throw new Error("SC preview rejected");
  return buf;
}
async function downloadYtdlp(url, isAudio){
  const clients = ["android","ios","web"];
  for(const client of clients){
    const tmp = path.join(os.tmpdir(), `faceless_shazam_${Date.now()}_${Math.random().toString(36).slice(2)}.${isAudio?"m4a":"mp4"}`);
    try{
      await ytdlp(url, { output: tmp, format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best", noPlaylist: true, quiet: true, noWarnings: true, extractorArgs: `youtube:player_client=${client}` });
      if(!fs.existsSync(tmp)) continue;
      const buf = fs.readFileSync(tmp); try{ fs.unlinkSync(tmp); }catch{}
      if(isAudio && buf.length < 400*1024) continue;
      if(buf.length) return buf;
    }catch(e){ console.log("[SHAZAM YTDLP FAIL]", client, e.message.slice(0,80)); }
  }
  throw new Error("yt-dlp failed");
}
async function downloadSmart(found, isAudio){
  const query = `${found.title} ${found.author}`;
  const errors=[];
  if(isAudio){
    try{ return await downloadPiped(found.videoId, true); }catch(e){ errors.push("Piped: "+e.message.slice(0,60)); }
    try{ return await downloadInvidious(found.videoId); }catch(e){ errors.push("Invidious: "+e.message.slice(0,60)); }
    try{ return await downloadSoundCloud(query); }catch(e){ errors.push("SoundCloud: "+e.message.slice(0,60)); }
    try{ return await downloadYtdlp(found.url, true); }catch(e){ errors.push("yt-dlp: "+e.message.slice(0,60)); }
    // NO DEEZER - no 30s preview
  } else {
    try{ return await downloadPiped(found.videoId, false); }catch(e){ errors.push("Piped: "+e.message.slice(0,60)); }
    try{ return await downloadYtdlp(found.url, false); }catch(e){ errors.push("yt-dlp: "+e.message.slice(0,60)); }
  }
  throw new Error(errors.join(" | "));
}

async function sendSong(sock, from, m, song){
  const fullName = `${song.title} ${song.artist}`.trim();
  const found = await searchVideo(fullName);
  if(!found){
    await sock.sendMessage(from, { text:`🎵 *SONG IDENTIFIED*\n\n🎶 Title: *${song.title}*\n👤 Artist: *${song.artist||"Unknown"}*\n${song.album?`💿 Album: *${song.album}*\n`:""}${song.url?`🔗 Shazam: ${song.url}\n`:""}` }, {quoted:m});
    return sock.sendMessage(from, { text:"⚠️ Song identified, but no downloadable video found." }, {quoted:m});
  }
  const details = `🎵 *SONG IDENTIFIED*\n\n` +
    `🎶 Title: *${found.title}*\n` +
    `👤 Artist / Channel: *${found.author}*\n` +
    `⏱️ Duration: *${found.duration}*\n` +
    `👁️ Views: *${found.views}*\n` +
    `📅 Uploaded: *${found.ago||"Unknown"}*\n` +
    `🔗 Link: ${found.url}\n\n` +
    `⏳ Downloading FULL Audio + Video...`;
  try{
    if(found.thumbnail){
      const thumb = await fetchBuffer(found.thumbnail, 30000);
      await sock.sendMessage(from, { image: thumb, caption: details }, {quoted:m});
    } else await sock.sendMessage(from, { text: details }, {quoted:m});
  }catch{ await sock.sendMessage(from, { text: details }, {quoted:m}); }

  let audioSent=false, videoSent=false, lastErr="";
  try{
    const audio = await downloadSmart(found, true);
    if(audio.length>1000){
      await sock.sendMessage(from, { audio, mimetype:"audio/mp4", fileName:`${cleanName(song.title)}.m4a` }, {quoted:m});
      audioSent=true;
    }
  }catch(e){ lastErr = e.message; console.log("[SHAZAM AUDIO]", e.message); }
  try{
    const video = await downloadSmart(found, false);
    if(video.length>1000 && video.length < 64*1024*1024){
      await sock.sendMessage(from, { video, mimetype:"video/mp4", caption:`🎬 *${found.title}*\n👤 ${found.author}\n⏱️ ${found.duration} | 👁️ ${found.views}` }, {quoted:m});
      videoSent=true;
    }
  }catch(e){ lastErr = e.message; console.log("[SHAZAM VIDEO]", e.message); }

  if(!audioSent && !videoSent){
    return sock.sendMessage(from, { text:`⚠️ Song identified, but download failed.\n\n🔗 Try link directly:\n${found.url}\n\nOr try .play ${fullName}\n\nError: ${lastErr.slice(0,200)}` }, {quoted:m});
  }
  return sock.sendMessage(from, { text:`✅ *FINISHED*\n\n🎵 ${found.title}\n👤 ${found.author}\n⏱️ ${found.duration} | 👁️ ${found.views}\n\nAudio: ${audioSent?"✅ Sent":"❌ Unavailable"}\nVideo: ${videoSent?"✅ Sent":"❌ Unavailable"}` }, {quoted:m});
}

module.exports = {
  name: "shazam",
  aliases: ["findsong","whatsong","musicfind"],
  desc: "Identify music from audio or video - FIXED v5",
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
      if(query && !context.quotedMessage && !getMediaType(message)){
        await reply(`🔎 Searching for: ${query}`);
        const found = await searchVideo(query);
        if(!found) return reply("❌ No matching song found.");
        return sendSong(sock,from,m,{ title:found.title, artist:found.author, cover:found.thumbnail });
      }
      const type = getMediaType(message);
      if(type==="sticker") return reply("❌ Stickers no get audio.\n\nReply to audio / voice note / video instead.");
      await reply("🎧 Downloading media for recognition...");
      const media = await getMedia(sock,m,from);
      if(!media) return reply("❌ Send or reply to audio / voice note / video with .shazam\n\nOr search by name:\n.shazam Asake");
      if(media.type==="sticker") return reply("❌ Sticker cannot be used.");
      await reply("⏳ Uploading audio for recognition...");
      // FIX: Always upload as .mp3 - Shazam APIs no fit read .audio / .mp4 audio
      const mediaUrl = await uploadFile(media.buffer, `faceless-shazam.mp3`);
      await reply("🎧 Listening... Identifying song (trying 7 providers)...");
      const song = await recognizeSong(mediaUrl);
      if(!song) return reply("❌ *Song not identified.*\n\nTips:\n• Send 10-20 sec clip, music loud, no talking\n• No WhatsApp voice note with low volume\n• Try again or use:\n.shazam Song Name");
      return await sendSong(sock,from,m,song);
    }catch(e){
      console.error("[SHAZAM ERROR]", e);
      return reply(`❌ *Shazam error*\n\n${String(e.message||e).slice(0,300)}\n\nTry again with shorter clip.`);
    }
  }
};
