"use strict";
// Commands/download.js - FACELESS X MD - FIXED v2
// FIX: YouTube "Sign in to confirm you're not a bot" - Render IP blocked for web client
// FIX: yt-dlp android client first -> Cobalt API -> ytdl-core
// FIX: Always send full details (title, channel, duration, views, thumbnail) + media

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const ytdl = require("@distube/ytdl-core");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const ANDROID_UA = "com.google.android.youtube/19.09.37 (Linux; U; Android 13; en_US)";
const client = axios.create({ timeout: 60000, headers: { "User-Agent": UA } });

function validHttpUrl(v){ try{ const u=new URL(v); return u.protocol==="http:"||u.protocol==="https:"; }catch{ return false; } }
function getYoutubeId(input){
  try{
    const u=new URL(input); let id=null;
    if(u.hostname.includes("youtu.be")) id=u.pathname.split("/").filter(Boolean)[0];
    else id=u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1];
    return /^[A-Za-z0-9_-]{11}$/.test(id||"") ? id : null;
  }catch{ return null; }
}
function safeFilename(v, fb="download"){ return String(v||fb).replace(/[<>:"/\\|?*\x00-\x1F]/g,"_").replace(/\s+/g," ").trim().slice(0,90)||fb; }
function formatViews(n){ n=Number(n||0); if(n>=1e6) return (n/1e6).toFixed(1)+"M"; if(n>=1e3) return (n/1e3).toFixed(1)+"K"; return String(n); }
function formatDuration(sec){ sec=Number(sec||0); if(!sec) return "Unknown"; const h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=sec%60; if(h) return `${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`; return `${m}:${String(s).padStart(2,"0")}`; }
async function fetchBuffer(url, extraHeaders={}){
  const r = await client.get(url, { responseType:"arraybuffer", maxContentLength:MAX_FILE, maxBodyLength:MAX_FILE, headers: extraHeaders });
  const buf = Buffer.from(r.data);
  if(!buf.length) throw new Error("Empty file from provider");
  if(buf.length>MAX_FILE) throw new Error("File > 64MB - WhatsApp limit");
  return { buffer:buf, mime:r.headers["content-type"]?.split(";")[0]||"application/octet-stream" };
}
async function fetchJson(url){ const r=await client.get(url,{headers:{Accept:"application/json"}}); return r.data; }

// ===== YOUTUBE INFO (no download, for full details) =====
async function getYoutubeInfo(url, id){
  try{
    const info = await ytdl.getInfo(url, { requestOptions:{ headers:{ "User-Agent": ANDROID_UA } } });
    const d = info.videoDetails;
    return { title:d.title||"Unknown", author:d.author?.name||d.ownerChannelName||"Unknown", duration:formatDuration(d.lengthSeconds), views:formatViews(d.viewCount), likes:formatViews(d.likes), thumbnail:d.thumbnails?.[d.thumbnails.length-1]?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url:`https://youtube.com/watch?v=${id}` };
  }catch{
    return { title:"YouTube Video", author:"Unknown", duration:"Unknown", views:"Unknown", likes:"Unknown", thumbnail:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url:`https://youtube.com/watch?v=${id}` };
  }
}
async function sendDetails(sock, from, m, info, type){
  const caption = `📥 *DOWNLOAD DETAILS*\n\n🎬 *Title:* ${info.title}\n👤 *Channel:* ${info.author}\n⏱️ *Duration:* ${info.duration}\n👁️ *Views:* ${info.views}\n👍 *Likes:* ${info.likes}\n🎧 *Type:* ${type}\n🔗 *Link:* ${info.url}\n\n© FACELESS X MD`;
  try{
    if(info.thumbnail){
      const {buffer} = await fetchBuffer(info.thumbnail);
      await sock.sendMessage(from, { image:buffer, caption }, { quoted:m });
      return;
    }
  }catch{}
  await sock.sendMessage(from, { text: caption }, { quoted:m });
}

// ===== DOWNLOAD CHAIN =====
// 1. yt-dlp ANDROID (bypasses "Sign in to confirm you're not a bot" on Render)
// 2. yt-dlp IOS
// 3. Cobalt API (no yt-dlp, server-side)
// 4. ytdl-core
async function downloadWithYtdlp(url, isAudio, attempt=0){
  const tmp = path.join(os.tmpdir(), `faceless_${Date.now()}_${attempt}.${isAudio?"m4a":"mp4"}`);
  const clients = [
    { name:"android", args:{ extractorArgs: "youtube:player_client=android", addHeader: [`User-Agent:${ANDROID_UA}`] } },
    { name:"ios", args:{ extractorArgs: "youtube:player_client=ios" } },
    { name:"web", args:{ extractorArgs: "youtube:player_client=web" } },
  ];
  const c = clients[attempt] || clients[0];
  try{
    await ytdlp(url, {
      output: tmp,
      format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
      noPlaylist: true,
      quiet: true,
      noWarnings: true,
      noCheckCertificates: true,
      geoBypass: true,
      ...c.args,
    });
    if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
    const buf = fs.readFileSync(tmp);
    try{ fs.unlinkSync(tmp); }catch{}
    if(buf.length < 1000) throw new Error("yt-dlp file too small");
    return buf;
  }catch(e){
    try{ if(fs.existsSync(tmp)) fs.unlinkSync(tmp); }catch{}
    if(attempt < 2) return downloadWithYtdlp(url, isAudio, attempt+1);
    throw e;
  }
}
async function downloadViaCobalt(url, isAudio){
  // Cobalt - https://api.cobalt.tools
  const res = await axios.post("https://api.cobalt.tools/api/json", {
    url, isAudioOnly: isAudio, aFormat: isAudio ? "mp3" : undefined,
    filenameStyle: "basic", videoQuality: "720",
  }, { timeout: 60000, headers: { "Content-Type":"application/json", Accept:"application/json" } });
  const data = res.data;
  if(data?.status==="error") throw new Error(data?.text || "Cobalt error");
  const dlUrl = data?.url;
  if(!dlUrl) throw new Error("Cobalt returned no download URL");
  const { buffer } = await fetchBuffer(dlUrl);
  return buffer;
}
async function downloadYoutubeFallback(id, isAudio){
  const url = `https://www.youtube.com/watch?v=${id}`;
  if(!ytdl.validateURL(url)) throw new Error("Invalid YouTube URL");
  const info = await ytdl.getInfo(url, { requestOptions:{ headers:{ "User-Agent": ANDROID_UA } } });
  const format = isAudio
    ? ytdl.chooseFormat(info.formats, { quality:"highestaudio", filter:"audioonly" })
    : ytdl.chooseFormat(info.formats, { quality:"lowestvideo", filter:"videoandaudio" });
  if(!format?.url) throw new Error("No format from ytdl-core");
  const { buffer } = await fetchBuffer(format.url);
  return { buffer, title: info.videoDetails.title };
}

// Master: tries all 3, returns buffer + which method worked
async function downloadYoutubeSmart(url, isAudio){
  let lastErr = null;
  try{ const buf = await downloadWithYtdlp(url, isAudio); return { buffer:buf, method:"yt-dlp android" }; }
  catch(e){ lastErr=e; console.log("[DL] yt-dlp android/ios/web failed:", e.message?.slice(0,200)); }
  try{ const buf = await downloadViaCobalt(url, isAudio); return { buffer:buf, method:"cobalt" }; }
  catch(e){ lastErr=e; console.log("[DL] Cobalt failed:", e.message?.slice(0,200)); }
  try{ const {buffer} = await downloadYoutubeFallback(getYoutubeId(url), isAudio); return { buffer, method:"ytdl-core" }; }
  catch(e){ lastErr=e; console.log("[DL] ytdl-core failed:", e.message?.slice(0,200)); }
  throw lastErr || new Error("All download methods failed - YouTube is blocking this server IP. Try again in a few minutes or use a different link.");
}

module.exports = {
  name: "download",
  aliases: ["dl","down","get"],
  desc: "Download media - fixed, no API key",
  category: "Download",
  ownerOnly: false,

  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a && a.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from||m?.key?.remoteJid; reply=ctx.reply||m?.reply; }
    if(!sock||!from) throw new Error("Missing chat context");
    if(!reply) reply = t => sock.sendMessage(from,{text:String(t)},{quoted:m});
    args = Array.isArray(args)? args.map(String) : String(args).split(/\s+/);
    const sub = (args[0]||"help").toLowerCase();
    const input = args.slice(1).join(" ").trim();
    const quoted = m ? {quoted:m} : {};
    const menu = "📥 *FACELESS DOWNLOAD*\n\n*YOUTUBE*\n• .download youtube <link>\n• .download ytaudio <link>\n• .download song <name>\n• .download thumbnail <link>\n\n*SOCIAL*\n• .download tiktok <link>\n• .download twitter <link>\n• .download instagram <link>\n• .download facebook <link>\n\n*IMAGES & FILES*\n• .download image <search>\n• .download wallpaper <search>\n• .download meme\n• .download gif <search>\n• .download sticker <direct image URL>\n• .download pinterest <direct image URL>\n• .download file <direct file URL>\n• .download qr <text>\n\nNo API key. yt-dlp android -> Cobalt -> ytdl-core.";

    if(["help","list","menu"].includes(sub)) return reply(menu);

    try{
      // --- YOUTUBE VIDEO / AUDIO - FIXED ---
      if(["youtube","ytvideo","video","ytaudio","audio"].includes(sub)){
        if(!input) return reply(`Usage: .download ${sub} <YouTube link>`);
        const id = getYoutubeId(input);
        if(!id) return reply("Invalid YouTube link.");
        const isAudio = ["ytaudio","audio"].includes(sub);
        const info = await getYoutubeInfo(input, id);
        await sendDetails(sock, from, m, info, isAudio ? "Audio (MP3/M4A)" : "Video (MP4 720p)");
        await reply(`⏳ Downloading ${isAudio?"audio":"video"}... trying yt-dlp android → Cobalt → ytdl-core`);
        const { buffer, method } = await downloadYoutubeSmart(input, isAudio);
        if(isAudio) return sock.sendMessage(from,{audio:buffer,mimetype:"audio/mp4",fileName:`${safeFilename(info.title)}.m4a`,ptt:false},quoted);
        return sock.sendMessage(from,{video:buffer,mimetype:"video/mp4",caption:`📥 ${info.title}\n👤 ${info.author} | ⏱️ ${info.duration} | Via ${method}\n© FACELESS X MD`},quoted);
      }

      // --- SONG SEARCH - FIXED ---
      if(sub==="song"){
        if(!input) return reply("Usage: .download song <song name>");
        await reply("🔎 Searching song...");
        const yts = require("yt-search");
        const res = await yts(input);
        const v = res.videos?.[0];
        if(!v) throw new Error("No song found");
        const info = { title:v.title, author:v.author?.name||"Unknown", duration:formatDuration(v.seconds), views:formatViews(v.views), likes:"-", thumbnail:v.thumbnail, url:v.url };
        await sendDetails(sock, from, m, info, "Audio (Song)");
        await reply("⏳ Downloading audio...");
        const { buffer } = await downloadYoutubeSmart(v.url, true);
        return sock.sendMessage(from,{audio:buffer,mimetype:"audio/mp4",fileName:`${safeFilename(v.title)}.m4a`},quoted);
      }

      // --- TIKTOK / IG / FB ---
      if(["tiktok","instagram","facebook","fb","ig"].includes(sub)){
        if(!input) return reply(`Usage: .download ${sub} <public link>`);
        if(!validHttpUrl(input)) return reply("Invalid URL.");
        await reply("⏳ Downloading via yt-dlp...");
        try{
          const buf = await downloadWithYtdlp(input, false);
          return sock.sendMessage(from,{video:buf,mimetype:"video/mp4",caption:`📥 ${sub} - FACELESS X MD`},quoted);
        }catch(e){
          console.log("[DL] yt-dlp social failed:", e.message);
          if(sub==="tiktok"){
            await reply("⚠️ Trying TikTok backup API...");
            const data = await fetchJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(input)}`);
            const url = data?.data?.play || data?.data?.wmplay;
            if(!url) throw new Error("TikTok backup also failed - link may be private");
            const {buffer} = await fetchBuffer(url);
            return sock.sendMessage(from,{video:buffer,mimetype:"video/mp4",caption:`🎵 ${data.data.title||""}`},quoted);
          }
          throw new Error("Could not download - link may be private / login required. Try a public link.");
        }
      }

      // --- TWITTER / X ---
      if(sub==="twitter"||sub==="x"){
        if(!input) return reply("Usage: .download twitter <post link>");
        const postId = (()=>{ try{ return new URL(input).pathname.match(/status\/(\d+)/)?.[1]; }catch{ return null; } })();
        if(!postId) return reply("Invalid X post link.");
        await reply("⏳ Getting X media...");
        try{
          const buf = await downloadWithYtdlp(input, false);
          return sock.sendMessage(from,{video:buf,mimetype:"video/mp4",caption:"🐦 X / Twitter"},quoted);
        }catch{
          const data = await fetchJson(`https://api.vxtwitter.com/Twitter/status/${postId}`);
          const media = data?.media_extended?.find(x=>x?.url);
          if(!media?.url) throw new Error("No public media in this post");
          const {buffer} = await fetchBuffer(media.url);
          if(media.type==="video") return sock.sendMessage(from,{video:buffer,mimetype:"video/mp4",caption:"🐦 X / Twitter"},quoted);
          return sock.sendMessage(from,{image:buffer,caption:"🐦 X / Twitter"},quoted);
        }
      }

      // --- IMAGE / WALLPAPER / MEME / GIF / STICKER / PINTEREST / THUMBNAIL / QR / FILE ---
      if(sub==="image"||sub==="wallpaper"){
        if(!input) return reply(`Usage: .download ${sub} <search words>`);
        await reply("🔎 Searching Wikimedia...");
        const search = await fetchJson("https://commons.wikimedia.org/w/api.php?"+new URLSearchParams({action:"query",generator:"search",gsrsearch:input,gsrnamespace:"6",gsrlimit:"10",prop:"imageinfo",iiprop:"url|mime",iiurlwidth:"1000",format:"json"}).toString());
        const pages = Object.values(search?.query?.pages||{});
        const page = pages.find(p=>p.imageinfo?.[0]?.thumburl||p.imageinfo?.[0]?.url);
        if(!page) throw new Error("No image found");
        const {buffer} = await fetchBuffer(page.imageinfo[0].thumburl||page.imageinfo[0].url);
        return sock.sendMessage(from,{image:buffer,caption:`🖼️ ${page.title.replace(/^File:/,"")}`},quoted);
      }
      if(sub==="meme"){
        const data = await fetchJson("https://meme-api.com/gimme");
        if(!data?.url) throw new Error("Meme provider returned nothing");
        const {buffer} = await fetchBuffer(data.url);
        return sock.sendMessage(from,{image:buffer,caption:data.title||"😂 Meme"},quoted);
      }
      if(sub==="gif"){
        if(!input) return reply("Usage: .download gif <search>");
        const search = await fetchJson("https://commons.wikimedia.org/w/api.php?"+new URLSearchParams({action:"query",generator:"search",gsrsearch:`${input} filetype:gif`,gsrnamespace:"6",gsrlimit:"10",prop:"imageinfo",iiprop:"url|mime",format:"json"}).toString());
        const pages = Object.values(search?.query?.pages||{});
        const page = pages.find(p=>p.imageinfo?.[0]?.mime==="image/gif");
        if(!page) throw new Error("No GIF found");
        const {buffer} = await fetchBuffer(page.imageinfo[0].url);
        return sock.sendMessage(from,{video:buffer,mimetype:"image/gif",gifPlayback:true,caption:`🎞️ ${page.title.replace(/^File:/,"")}`},quoted);
      }
      if(sub==="sticker"){
        if(!input) return reply("Usage: .download sticker <direct image URL>");
        const converted = "https://wsrv.nl/?"+new URLSearchParams({url:input,w:"512",h:"512",fit:"contain",output:"webp"}).toString();
        const {buffer} = await fetchBuffer(converted);
        return sock.sendMessage(from,{sticker:buffer},quoted);
      }
      if(sub==="pinterest"){
        if(!input) return reply("Usage: .download pinterest <direct image URL>");
        const {buffer} = await fetchBuffer(input);
        return sock.sendMessage(from,{image:buffer,caption:"📌 Pinterest"},quoted);
      }
      if(sub==="thumbnail"){
        if(!input) return reply("Usage: .download thumbnail <YouTube link>");
        const id = getYoutubeId(input); if(!id) return reply("Invalid YouTube link.");
        for(const u of [`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,`https://i.ytimg.com/vi/${id}/hqdefault.jpg`]){
          try{ const {buffer,mime}=await fetchBuffer(u); if(mime.startsWith("image/")) return sock.sendMessage(from,{image:buffer,caption:"🖼️ Thumbnail"},quoted); }catch{}
        }
        throw new Error("Thumbnail unavailable");
      }
      if(sub==="qr"){
        if(!input) return reply("Usage: .download qr <text>");
        const {buffer} = await fetchBuffer("https://api.qrserver.com/v1/create-qr-code/?"+new URLSearchParams({size:"500x500",data:input}).toString());
        return sock.sendMessage(from,{image:buffer,caption:`QR: ${input}`},quoted);
      }
      if(sub==="file"){
        if(!input) return reply("Usage: .download file <direct file URL>");
        const {buffer,mime} = await fetchBuffer(input);
        const name = decodeURIComponent(new URL(input).pathname.split("/").pop()||"file");
        return sock.sendMessage(from,{document:buffer,mimetype:mime,fileName:safeFilename(name,"file")},quoted);
      }

      return reply(`❌ Unknown download command.\n\n${menu}`);
    }catch(error){
      console.error("[FACELESS DOWNLOAD]", error?.stack||error);
      return reply(`❌ Download failed: ${String(error?.message||"Unknown").slice(0,350)}`);
    }
  }
};
