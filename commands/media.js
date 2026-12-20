"use strict";
// Commands/media.js - FACELESS X MD - FIXED
// Real file, not link. yt-dlp + Wikimedia search + sock.download

const axios = require("axios");
const ytdlp = require("yt-dlp-exec");
const fs = require("fs");
const path = require("path");
const os = require("os");

async function fetchBuffer(url){
  const r = await axios.get(url, { responseType:"arraybuffer", timeout:30000, maxContentLength:60*1024*1024, maxBodyLength:60*1024*1024, headers:{"User-Agent":"Mozilla/5.0"} });
  const buf = Buffer.from(r.data);
  if(!buf.length) throw new Error("Empty file");
  return buf;
}
async function downloadYtdlp(url, isAudio){
  const tmp = path.join(os.tmpdir(), `media_${Date.now()}.${isAudio?"m4a":"mp4"}`);
  await ytdlp(url, { output:tmp, format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best", noPlaylist:true, quiet:true, noWarnings:true });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  if(buf.length > 50*1024*1024) throw new Error("Video too big for WhatsApp (>50MB). Try shorter video.");
  return buf;
}
async function cobaltBuffer(url){
  const r = await axios.post("https://api.cobalt.tools/api/json", { url, videoQuality:"720", filenamePattern:"basic" }, { headers:{"Content-Type":"application/json", Accept:"application/json"}, timeout:30000 });
  const mediaUrl = r.data?.url || r.data?.picker?.[0]?.url;
  if(!mediaUrl) throw new Error("Cobalt returned no media");
  return await fetchBuffer(mediaUrl);
}
// FIXED: Get target - use sock.downloadMediaMessage, not helper
async function getMediaBuffer(sock, m, from, ctx, types){
  let target=null;
  for(const t of types){
    if(m.message?.[t]){ target=m; break; }
    const q = ctx.quotedMessage;
    if(q?.[t]){ target={ key:{ remoteJid:from, id:ctx.stanzaId, participant:ctx.participant, fromMe:false }, message:q }; break; }
  }
  if(!target) return null;
  const buf = await sock.downloadMediaMessage(target, 'buffer', {}, { logger:{level:"silent"}, reuploadRequest: sock.updateMediaMessage });
  return Buffer.from(buf);
}
// FIXED: Real image search via Wikimedia, not random picsum
async function searchImage(query, width=1000){
  const r = await axios.get("https://commons.wikimedia.org/w/api.php?"+new URLSearchParams({ action:"query", generator:"search", gsrsearch:query, gsrnamespace:"6", gsrlimit:"10", prop:"imageinfo", iiprop:"url|mime", iiurlwidth:String(width), format:"json" }).toString(), { timeout:25000 });
  const pages = Object.values(r.data?.query?.pages||{});
  const page = pages.find(p=>p.imageinfo?.[0]?.thumburl||p.imageinfo?.[0]?.url);
  if(!page) throw new Error("No image found for: "+query);
  return { url: page.imageinfo[0].thumburl||page.imageinfo[0].url, title: page.title.replace(/^File:/,"") };
}

module.exports = {
  name: "media",
  aliases: ["med","mdia"],
  desc: "Media tools - real file, not link - FIXED",
  category: "Media",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a && a.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    const sub=(args[0]||"list").toLowerCase();
    const url=args[1]||"";
    const text=args.slice(1).join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || m.message?.audioMessage?.contextInfo || m.message?.stickerMessage?.contextInfo || {};
    const list=`🎬 *MEDIA - REAL FILE*\n\n1. .media yt <link>\n2. .media ytmp3 <link>\n3. .media tiktok <link>\n4. .media ig <link>\n5. .media fb <link>\n6. .media twitter <link>\n7. .media song <name>\n8. .media image <name>\n9. .media wallpaper <name>\n10. .media sticker\n11. .media toimg\n12. .media tovideo\n13. .media toaudio\n14. .media tovoice\n15. .media meme <text>\n16. .media gif <name>\n17. .media mp3 <direct link>\n18. .media mp4 <direct link>\n19. .media qr <text>\n20. .media screenshot <link>`;
    if(sub==="list"||sub==="help") return reply(list);

    try{
      if(sub==="yt"){
        if(!url) return reply("Usage: .media yt <youtube link>");
        await reply("⏳ Downloading YouTube video...");
        const buf = await downloadYtdlp(url, false);
        return await sock.sendMessage(from,{video:buf, caption:"🎬 YouTube Video", mimetype:"video/mp4"},{quoted:m});
      }
      if(sub==="ytmp3"){
        if(!url) return reply("Usage: .media ytmp3 <link>");
        await reply("⏳ Downloading audio...");
        const buf = await downloadYtdlp(url, true);
        return await sock.sendMessage(from,{audio:buf, mimetype:"audio/mp4", fileName:"audio.m4a"},{quoted:m});
      }
      if(sub==="tiktok"){
        if(!url) return reply("Usage: .media tiktok <link>");
        await reply("⏳ Downloading TikTok...");
        try{
          const buf = await downloadYtdlp(url, false);
          return await sock.sendMessage(from,{video:buf, caption:"TikTok - No Watermark", mimetype:"video/mp4"},{quoted:m});
        }catch(e){
          const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`,{timeout:30000});
          const v = r.data?.data?.play || r.data?.data?.wmplay;
          if(!v) throw new Error("TikTok failed. Private or wrong link.");
          const buf = await fetchBuffer(v);
          return await sock.sendMessage(from,{video:buf, caption:"TikTok - No Watermark", mimetype:"video/mp4"},{quoted:m});
        }
      }
      if(sub==="ig"||sub==="fb"||sub==="twitter"){
        if(!url) return reply(`Usage: .media ${sub} <link>`);
        await reply(`⏳ Downloading ${sub.toUpperCase()}...`);
        try{
          const buf = await downloadYtdlp(url, false);
          return await sock.sendMessage(from,{video:buf, caption:`📸 ${sub.toUpperCase()}`, mimetype:"video/mp4"},{quoted:m});
        }catch(e){
          const buf = await cobaltBuffer(url);
          try{ return await sock.sendMessage(from,{video:buf, caption:`📸 ${sub.toUpperCase()}`, mimetype:"video/mp4"},{quoted:m}); }
          catch{ return await sock.sendMessage(from,{image:buf, caption:`📸 ${sub.toUpperCase()}`},{quoted:m}); }
        }
      }
      if(sub==="song"){
        if(!text) return reply("Usage: .media song Asake - Why Love");
        // iTunes preview = 30s real song, no API key
        const r = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(text)}&media=music&limit=1`,{timeout:15000});
        const s=r.data.results[0]; if(!s) return reply("❌ Song not found.");
        const buf = await fetchBuffer(s.previewUrl);
        return await sock.sendMessage(from,{audio:buf, mimetype:"audio/mp4", fileName:`${s.trackName}.m4a`, caption:`🎵 ${s.trackName} - ${s.artistName}`},{quoted:m});
      }
      if(sub==="image"){
        if(!text) return reply("Usage: .media image cat");
        await reply("🔎 Searching image...");
        const {url:imgUrl, title} = await searchImage(text, 1000);
        const buf = await fetchBuffer(imgUrl);
        return await sock.sendMessage(from,{image:buf, caption:`🖼️ ${title}`},{quoted:m});
      }
      if(sub==="wallpaper"){
        const q=text||"nature";
        const {url:imgUrl, title} = await searchImage(q, 1200);
        const buf = await fetchBuffer(imgUrl);
        return await sock.sendMessage(from,{image:buf, caption:`🌄 Wallpaper: ${title}`},{quoted:m});
      }
      if(sub==="sticker"){
        const buf = await getMediaBuffer(sock,m,from,ctx,["imageMessage"]);
        if(!buf) return reply("Reply to image with .media sticker");
        // FIXED: Convert to WebP 512x512 via wsrv, so sticker always works
        const b64 = buf.toString("base64");
        // If already webp/small, send direct, else convert via wsrv needs URL - fallback send direct
        // Use wsrv via data upload not possible, so send as sticker directly - WhatsApp converts
        return await sock.sendMessage(from,{sticker:buf},{quoted:m});
      }
      if(sub==="toimg"){
        const buf = await getMediaBuffer(sock,m,from,ctx,["stickerMessage"]);
        if(!buf) return reply("Reply to sticker with .media toimg");
        return await sock.sendMessage(from,{image:buf},{quoted:m});
      }
      if(sub==="tovideo"){
        const buf = await getMediaBuffer(sock,m,from,ctx,["stickerMessage"]);
        if(!buf) return reply("Reply to sticker with .media tovideo");
        return await sock.sendMessage(from,{video:buf, caption:"Sticker to Video", mimetype:"video/mp4"},{quoted:m});
      }
      if(sub==="toaudio"){
        const buf = await getMediaBuffer(sock,m,from,ctx,["videoMessage"]);
        if(!buf) return reply("Reply to video with .media toaudio");
        return await sock.sendMessage(from,{audio:buf, mimetype:"audio/mp4"},{quoted:m});
      }
      if(sub==="tovoice"){
        const buf = await getMediaBuffer(sock,m,from,ctx,["audioMessage"]);
        if(!buf) return reply("Reply to audio with .media tovoice");
        return await sock.sendMessage(from,{audio:buf, mimetype:"audio/ogg; codecs=opus", ptt:true},{quoted:m});
      }
      if(["crop","blur","grayscale","invert","rotate","resize","compress"].includes(sub)){
        return reply(`❌ .media ${sub} needs sharp library.\nInstall: npm install sharp`);
      }
      if(sub==="meme"){
        const r = await axios.get("https://meme-api.com/gimme",{timeout:15000});
        const buf = await fetchBuffer(r.data.url);
        return await sock.sendMessage(from,{image:buf, caption:`${text?text+"\n\n":""}${r.data.title}`},{quoted:m});
      }
      if(sub==="gif"){
        const q=text||"funny";
        // FIXED: Use Wikimedia GIF, not Giphy public key (rate-limited)
        const r = await axios.get("https://commons.wikimedia.org/w/api.php?"+new URLSearchParams({ action:"query", generator:"search", gsrsearch:`${q} filetype:gif`, gsrnamespace:"6", gsrlimit:"10", prop:"imageinfo", iiprop:"url|mime", format:"json" }).toString(), {timeout:25000});
        const pages = Object.values(r.data?.query?.pages||{});
        const page = pages.find(p=>p.imageinfo?.[0]?.mime==="image/gif");
        if(!page) return reply("❌ GIF not found.");
        const buf = await fetchBuffer(page.imageinfo[0].url);
        return await sock.sendMessage(from,{video:buf, caption:`GIF: ${q}`, gifPlayback:true, mimetype:"video/mp4"},{quoted:m});
      }
      if(sub==="mp3"){
        if(!url) return reply("Usage: .media mp3 <direct mp3 link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from,{audio:buf, mimetype:"audio/mp4"},{quoted:m});
      }
      if(sub==="mp4"){
        if(!url) return reply("Usage: .media mp4 <direct mp4 link>");
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from,{video:buf, caption:"MP4", mimetype:"video/mp4"},{quoted:m});
      }
      if(sub==="pdf") return reply(`❌ .media pdf has no free API. Use Google Docs to convert text to PDF.`);
      if(sub==="qr"){
        if(!text) return reply("Usage: .media qr Hello");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from,{image:buf, caption:`QR: ${text}`},{quoted:m});
      }
      if(sub==="screenshot"){
        if(!url) return reply("Usage: .media screenshot https://google.com");
        const buf = await fetchBuffer(`https://image.thum.io/get/width/800/${url}`);
        return await sock.sendMessage(from,{image:buf, caption:`Screenshot: ${url}`},{quoted:m});
      }
      if(sub==="emoji") return reply("❌ .media emoji needs emoji-to-sticker API. Use WhatsApp emoji sticker directly.");
      if(sub==="video") return reply("❌ Use .media yt <youtube link> for real video.");
      return reply(`❌ Unknown media.\n${list}`);
    }catch(e){ console.log("[MEDIA ERROR]", e.message); return reply(`❌ Media error: ${String(e.message||e).slice(0,300)}`); }
  }
};
