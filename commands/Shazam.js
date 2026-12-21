"use strict";
// FACELESS X MD - SHAZAM FIXED v4 - RENDER IP BLOCK FIX
// Details: yt-search (real title, artist, thumbnail, duration, views)
// Download: Piped -> SoundCloud -> Deezer -> yt-dlp (last)
// No Cobalt - Cobalt endpoint don change, e dey return 404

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

// ===== NEW DOWNLOAD - FIXED FOR RENDER =====
const PIPED = ["https://piped.video","https://pipedapi.kavin.rocks","https://pipedapi-libre.kavin.rocks","https://pipedapi.adminforge.de"];

async function downloadPiped(videoId, isAudio){
  for(const base of PIPED){
    try{
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout:15000, headers:HEADERS });
      if(isAudio){
        const streams = r.data?.audioStreams||[];
        if(!streams.length) continue;
        streams.sort((a,b)=>(b.bitrate||0)-(a.bitrate||0));
        const buf = await fetchBuffer(streams[0].url, 90000);
        if(buf.length>1000) return buf;
      } else {
        const streams = r.data?.videoStreams||[];
        // Find 720p mp4 with audio, or fallback to adaptive + audio merge not needed - use videoStreams with audio
        let s = streams.find(x=>x.mimeType?.includes("mp4") && x.quality?.includes("720p")) || streams.find(x=>x.mimeType?.includes("mp4"));
        if(!s) continue;
        const buf = await fetchBuffer(s.url, 90000);
        if(buf.length>1000 && buf.length < 64*1024*1024) return buf;
      }
    }catch(e){ console.log("[SHAZAM PIPED FAIL]", base, e.message.slice(0,100)); continue; }
  }
  throw new Error("Piped failed");
}

async function downloadSoundCloud(query){
  try{
    const r = await axios.get(`https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`, { headers:HEADERS, timeout:15000 });
    const match = r.data.match(/soundcloud\.com\/[^"]+\/[^"\/\s]+/g);
    if(!match) throw new Error("No SoundCloud result");
    const url = "https://" + match.find(u=>!u.includes("/search") && !u.includes("/tags"));
    if(!url) throw new Error("No SC url");
    const tmp = path.join(os.tmpdir(), `faceless_sc_${Date.now()}.mp3`);
    await ytdlp(url, { output: tmp, format:"bestaudio/best", noPlaylist:true, quiet:true, noWarnings:true });
    if(!fs.existsSync(tmp)) throw new Error("SC no file");
    const buf = fs.readFileSync(tmp); try{fs.unlinkSync(tmp);}catch{}
    if(!buf.length) throw new Error("SC empty");
    return buf;
  }catch(e){ throw new Error("SoundCloud: "+e.message); }
}

async function downloadDeezer(query){
  const r = await axios.get(`https://api.deezer.com/search?q=${encodeURIComponent(query)}`, { timeout:15000 });
  const track = r.data?.data?.[0];
  if(!track?.preview) throw new Error("No Deezer preview");
  const buf = await fetchBuffer(track.preview, 30000);
  if(!buf.length) throw new Error("Deezer empty");
  return buf;
}

async function downloadYtdlp(url, isAudio){
  const tmp = path.join(os.tmpdir(), `faceless_shazam_${Date.now()}_${Math.random().toString(36).slice(2)}.${isAudio?"m4a":"mp4"}`);
  await ytdlp(url, {
    output: tmp,
    format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
    extractorArgs: "youtube:player_client=android,web",
    userAgent: "com.google.android.youtube/19.09.37 (Linux; U; Android 11; en_US)",
    retries: 1,
  });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  return buf;
}

async function downloadSmart(found, isAudio){
  const query = `${found.title} ${found.author}`;
  const errors=[];
  // AUDIO ORDER: Piped -> SoundCloud -> yt-dlp -> Deezer (30s preview last)
  // VIDEO ORDER: Piped -> yt-dlp
  if(isAudio){
    try{ console.log("[SHAZAM DL] Piped audio..."); return await downloadPiped(found.videoId, true); }catch(e){ errors.push("Piped: "+e.message.slice(0,80)); }
    try{ console.log("[SHAZAM DL] SoundCloud..."); return await downloadSoundCloud(query); }catch(e){ errors.push("SoundCloud: "+e.message.slice(0,80)); }
    try{ console.log("[SHAZAM DL] yt-dlp..."); return await downloadYtdlp(found.url, true); }catch(e){ errors.push("yt-dlp: "+e.message.slice(0,80)); }
    try{ console.log("[SHAZAM DL] Deezer..."); return await downloadDeezer(query); }catch(e){ errors.push("Deezer: "+e.message.slice(0,80)); }
  } else {
    try{ console.log("[SHAZAM DL] Piped video..."); return await downloadPiped(found.videoId, false); }catch(e){ errors.push("Piped: "+e.message.slice(0,80)); }
    try{ console.log("[SHAZAM DL] yt-dlp video..."); return await downloadYtdlp(found.url, false); }catch(e){ errors.push("yt-dlp: "+e.message.slice(0,80)); }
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
  // SAME DETAILS FORMAT - REAL PFP / THUMBNAIL / DURATION / VIEWS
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
