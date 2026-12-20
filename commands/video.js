"use strict";
// Commands/video.js - FACELESS X MD - FIXED
// VIDEO 30 - Uses yt-dlp-exec + yt-search, NO Invidious

const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

async function downloadVideo(query){
  const res = await yts(`${query} video`);
  const v = res.videos?.[0];
  if(!v) throw new Error("Not found on YouTube");
  const tmp = path.join(os.tmpdir(), `faceless_video_${Date.now()}.mp4`);
  await ytdlp(v.url, {
    output: tmp,
    format: "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true, quiet: true, noWarnings: true,
  });
  if(!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try{ fs.unlinkSync(tmp); }catch{}
  if(!buf || buf.length < 1000) throw new Error("Empty download");
  if(buf.length > 64*1024*1024) throw new Error("File too big (>64MB WhatsApp limit), try shorter video");
  return { buf, title: v.title || query, author: v.author?.name || "Unknown" };
}

module.exports = {
  name: "video",
  aliases: ["vid","videos","vids"],
  desc: "Videos - 30 categories - FIXED",
  category: "Media",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a && a.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});

    const sub=(args[0]||"list").toLowerCase();
    const text=args.slice(1).join(" ");
    const list=`🎬 *VIDEO - 30*\n\n1. .video funny\n2. .video cat\n3. .video dog\n4. .video anime\n5. .video nature\n6. .video space\n7. .video ocean\n8. .video city\n9. .video football\n10. .video dance\n11. .video music\n12. .video motivation\n13. .video love\n14. .video sad\n15. .video happy\n16. .video car\n17. .video bike\n18. .video food\n19. .video gaming\n20. .video tech\n21. .video science\n22. .video animal\n23. .video baby\n24. .video wedding\n25. .video travel\n26. .video workout\n27. .video cooking\n28. .video magic\n29. .video search <name>\n30. .video random`;
    if(sub==="list"||sub==="help") return reply(list);
    try{
      const CATS=["funny","cat","dog","anime","nature","space","ocean","city","football","dance","music","motivation","love","sad","happy","car","bike","food","gaming","tech","science","animal","baby","wedding","travel","workout","cooking","magic"];
      if(sub==="search"){
        if(!text) return reply("Usage: .video search cat funny");
        await reply(`⏳ Searching video for "${text}"...`);
        const {buf,title}=await downloadVideo(text);
        return await sock.sendMessage(from,{video:buf,caption:`🎬 Video: ${title}`,mimetype:"video/mp4"},{quoted:m});
      }
      if(sub==="random"){
        const pick=CATS[Math.floor(Math.random()*CATS.length)];
        await reply(`⏳ Getting random video: ${pick}...`);
        const {buf,title}=await downloadVideo(pick);
        return await sock.sendMessage(from,{video:buf,caption:`🎬 Random: ${title}`,mimetype:"video/mp4"},{quoted:m});
      }
      if(CATS.includes(sub)){
        await reply(`⏳ Downloading ${sub} video...`);
        const {buf,title}=await downloadVideo(sub);
        return await sock.sendMessage(from,{video:buf,caption:`🎬 ${title}`,mimetype:"video/mp4"},{quoted:m});
      }
      return reply(`❌ Unknown video.\n${list}`);
    }catch(e){
      console.log("[VIDEO ERROR]", e.message);
      return reply(`❌ Video error: ${String(e.message||e).slice(0,300)}\nTry again or use .download youtube <link>`);
    }
  }
};
