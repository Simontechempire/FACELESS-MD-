// Commands/download.js - FACELESS X MD - FIXED
// Uses yt-dlp-exec (from your package.json) + ytdl-core fallback + public APIs
// No API key. If one method dies, it tries the next.

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const ytdl = require("@distube/ytdl-core");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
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
async function fetchBuffer(url){
  const r = await client.get(url, { responseType:"arraybuffer", maxContentLength:MAX_FILE, maxBodyLength:MAX_FILE });
  const buf = Buffer.from(r.data);
  if(!buf.length) throw new Error("Empty file from provider");
  if(buf.length>MAX_FILE) throw new Error("File > 64MB - WhatsApp limit");
  return { buffer:buf, mime:r.headers["content-type"]?.split(";")[0]||"application/octet-stream" };
}
async function fetchJson(url){ const r=await client.get(url,{headers:{Accept:"application/json"}}); return r.data; }

// --- YT-DLP CORE FIX: Try yt-dlp, then ytdl-core, then Invidious ---
async function downloadWithYtdlp(url, isAudio){
  const tmp = path.join(os.tmpdir(), `faceless_${Date.now()}.${isAudio?"m4a":"mp4"}`);
  // yt-dlp-exec downloads binary automatically on first run
  await ytdlp(url, {
    output: tmp,
    format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true,
    quiet: true,
    noWarnings: true,
  });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  return buf;
}
async function downloadYoutubeFallback(id, isAudio){
  // ytdl-core fallback
  const url = `https://www.youtube.com/watch?v=${id}`;
  if(!ytdl.validateURL(url)) throw new Error("Invalid YouTube URL");
  const info = await ytdl.getInfo(url);
  const format = isAudio
    ? ytdl.chooseFormat(info.formats, { quality:"highestaudio", filter:"audioonly" })
    : ytdl.chooseFormat(info.formats, { quality:"lowestvideo", filter:"videoandaudio" });
  if(!format?.url) throw new Error("No format from ytdl-core");
  const { buffer } = await fetchBuffer(format.url);
  return { buffer, title: info.videoDetails.title };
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
    const menu = "📥 *FACELESS DOWNLOAD*\n\n*YOUTUBE*\n• .download youtube <link>\n• .download ytaudio <link>\n• .download song <name>\n• .download thumbnail <link>\n\n*SOCIAL*\n• .download tiktok <link>\n• .download twitter <link>\n• .download instagram <link>\n• .download facebook <link>\n\n*IMAGES & FILES*\n• .download image <search>\n• .download wallpaper <search>\n• .download meme\n• .download gif <search>\n• .download sticker <direct image URL>\n• .download pinterest <direct image URL>\n• .download file <direct file URL>\n• .download qr <text>\n\nNo API key. yt-dlp first, fallback auto.";

    if(["help","list","menu"].includes(sub)) return reply(menu);

    try{
      // --- YOUTUBE VIDEO / AUDIO - FIXED ---
      if(["youtube","ytvideo","video","ytaudio","audio"].includes(sub)){
        if(!input) return reply(`Usage: .download ${sub} <YouTube link>`);
        const id = getYoutubeId(input);
        if(!id) return reply("Invalid YouTube link.");
        const isAudio = ["ytaudio","audio"].includes(sub);
        await reply(isAudio ? "⏳ Getting YouTube audio via yt-dlp..." : "⏳ Downloading YouTube video via yt-dlp...");
        try{
          const buf = await downloadWithYtdlp(input, isAudio);
          if(isAudio) return sock.sendMessage(from,{audio:buf,mimetype:"audio/mp4",fileName:`${safeFilename("audio")}.m4a`,ptt:false},quoted);
          return sock.sendMessage(from,{video:buf,mimetype:"video/mp4",caption:"📥 Downloaded - FACELESS X MD"},quoted);
        }catch(e1){
          console.log("[DL] yt-dlp failed, trying ytdl-core:", e1.message);
          await reply("⚠️ yt-dlp failed, trying backup...");
          const {buffer,title} = await downloadYoutubeFallback(id, isAudio);
          if(isAudio) return sock.sendMessage(from,{audio:buffer,mimetype:"audio/mp4",fileName:`${safeFilename(title)}.m4a`},quoted);
          return sock.sendMessage(from,{video:buffer,mimetype:"video/mp4",caption:`📥 ${title}`},quoted);
        }
      }

      // --- SONG SEARCH - FIXED (uses yt-search from package.json) ---
      if(sub==="song"){
        if(!input) return reply("Usage: .download song <song name>");
        await reply("🔎 Searching song...");
        const yts = require("yt-search");
        const res = await yts(input);
        const v = res.videos?.[0];
        if(!v) throw new Error("No song found");
        await reply(`🎵 Found: ${v.title}\n⏳ Downloading audio...`);
        const buf = await downloadWithYtdlp(v.url, true);
        return sock.sendMessage(from,{audio:buf,mimetype:"audio/mp4",fileName:`${safeFilename(v.title)}.m4a`},quoted);
      }

      // --- TIKTOK / IG / FB - FIXED (yt-dlp first, API fallback) ---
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

      // --- IMAGE / WALLPAPER / MEME / GIF / STICKER / PINTEREST / THUMBNAIL / QR / FILE (keep your old logic, it was good) ---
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
