"use strict";
// FACELESS X MD - SHAZAM FIXED - No Invidious, yt-dlp + yt-search
// Recognition: 5 free providers, fallback to search by name

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_MEDIA_SIZE = 25 * 1024 * 1024;
const HEADERS = { "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Accept":"*/*" };

function cleanName(v){ return String(v||"Unknown").replace(/[<>:"/\\|?*\x00-\x1F]/g,"").replace(/\s+/g," ").trim().slice(0,100); }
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
  // FIXED: use sock.downloadMediaMessage, not Baileys helper with fake key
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

// FIXED: 5 providers, not 3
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

// FIXED: yt-search, not Invidious
async function searchVideo(query){
  const res = await yts(query);
  const v = res.videos?.[0];
  if(!v) return null;
  return { title:v.title, author:v.author?.name||"Unknown", url:v.url, videoId:v.videoId, thumbnail:v.thumbnail };
}

// FIXED: yt-dlp download, not Invidious formatStreams
async function downloadWithYtdlp(url, isAudio){
  const tmp = path.join(os.tmpdir(), `faceless_shazam_${Date.now()}.${isAudio?"m4a":"mp4"}`);
  await ytdlp(url, { output:tmp, format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best", noPlaylist:true, quiet:true, noWarnings:true });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  return buf;
}

async function sendSong(sock, from, m, song){
  const fullName = `${song.title} ${song.artist}`.trim();
  await sock.sendMessage(from, { text:`🎵 *SONG IDENTIFIED*\n\n🎶 Title: *${song.title}*\n👤 Artist: *${song.artist||"Unknown"}*\n${song.album?`💿 Album: *${song.album}*\n`:""}${song.url?`🔗 Shazam: ${song.url}\n`:""}` }, {quoted:m});
  if(song.cover){
    try{ const cover = await fetchBuffer(song.cover, 30000); await sock.sendMessage(from, { image:cover, caption:`🎧 ${song.title}\n👤 ${song.artist||"Unknown"}` }, {quoted:m}); }catch(e){ console.log("[COVER]", e.message); }
  }
  const found = await searchVideo(fullName);
  if(!found) return sock.sendMessage(from, { text:"⚠️ Song identified, but no downloadable video found." }, {quoted:m});

  let audioSent=false, videoSent=false;
  try{
    const audio = await downloadWithYtdlp(found.url, true);
    if(audio.length>1000){
      await sock.sendMessage(from, { audio, mimetype:"audio/mp4", fileName:`${cleanName(song.title)}.m4a` }, {quoted:m});
      audioSent=true;
    }
  }catch(e){ console.log("[SHAZAM AUDIO]", e.message); }
  try{
    const video = await downloadWithYtdlp(found.url, false);
    if(video.length>1000 && video.length < 64*1024*1024){
      await sock.sendMessage(from, { video, mimetype:"video/mp4", caption:`🎬 *${song.title}*\n👤 ${song.artist||"Unknown"}` }, {quoted:m});
      videoSent=true;
    }
  }catch(e){ console.log("[SHAZAM VIDEO]", e.message); }

  if(!audioSent && !videoSent) return sock.sendMessage(from, { text:"⚠️ Song identified, but download failed - try .play "+fullName }, {quoted:m});
  return sock.sendMessage(from, { text:`✅ *FINISHED*\n\n🎵 ${song.title}\n👤 ${song.artist||"Unknown"}\n\nAudio: ${audioSent?"Sent":"Unavailable"}\nMP4: ${videoSent?"Sent":"Unavailable"}` }, {quoted:m});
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
