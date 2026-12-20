"use strict";
// Commands/image.js - FACELESS X MD - FIXED
// .image search cat = REAL cat image, not random picsum

const axios = require("axios");

async function fetchBuffer(url){
  const r = await axios.get(url, { responseType:"arraybuffer", timeout:20000, headers:{"User-Agent":"Mozilla/5.0"} });
  return Buffer.from(r.data);
}
// FIXED: Real search via Wikimedia Commons - matches query
async function wikimediaSearch(query, width=1000){
  try{
    const r = await axios.get("https://commons.wikimedia.org/w/api.php", {
      params: { action:"query", generator:"search", gsrsearch:query, gsrnamespace:"6", gsrlimit:"10", prop:"imageinfo", iiprop:"url|mime", iiurlwidth:width, format:"json" },
      timeout:20000, headers:{"User-Agent":"Mozilla/5.0"}
    });
    const pages = Object.values(r.data?.query?.pages||{});
    const page = pages.find(p=> (p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url) && p.imageinfo[0].mime?.startsWith("image/"));
    if(!page) return null;
    return { url: page.imageinfo[0].thumburl || page.imageinfo[0].url, title: page.title.replace(/^File:/,"") };
  }catch(e){ console.log("[WIKIMEDIA]", e.message); return null; }
}
async function sendWikimedia(sock, from, m, query, caption){
  const found = await wikimediaSearch(query);
  if(found){
    const buf = await fetchBuffer(found.url);
    return await sock.sendMessage(from, { image:buf, caption: caption || `🖼️ ${found.title}` }, {quoted:m});
  }
  // Fallback: picsum random if Wikimedia has nothing
  const buf = await fetchBuffer(`https://picsum.photos/800/1000?random=${encodeURIComponent(query)}`);
  return await sock.sendMessage(from, { image:buf, caption: caption || `🖼️ ${query} (random fallback)` }, {quoted:m});
}

module.exports = {
  name: "image",
  aliases: ["img","pic","photo"],
  desc: "30 images - real search, not random - FIXED",
  category: "Media",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,reply;
    if(a && a.sock){ ({sock,m,args=[],from,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});

    const sub=(args[0]||"list").toLowerCase();
    const text=args.slice(1).join(" ");
    const list=`🖼️ *IMAGE - 30*\n\n1. .image search <name>\n2. .image wallpaper <name>\n3. .image anime\n4. .image waifu\n5. .image neko\n6. .image cat\n7. .image dog\n8. .image meme\n9. .image quote\n10. .image nature\n11. .image car\n12. .image bike\n13. .image food\n14. .image football\n15. .image space\n16. .image ocean\n17. .image mountain\n18. .image city\n19. .image flower\n20. .image animal\n21. .image baby\n22. .image couple\n23. .image sad\n24. .image happy\n25. .image love\n26. .image dark\n27. .image aesthetic\n28. .image funny\n29. .image random\n30. .image logo <text>`;
    if(sub==="list"||sub==="help") return reply(list);

    try{
      if(sub==="search"){
        if(!text) return reply("Usage: .image search cat");
        await reply(`🔎 Searching image for "${text}"...`);
        return await sendWikimedia(sock,from,m,text,`🖼️ Search: ${text}`);
      }
      if(sub==="wallpaper"){
        const q=text||"nature wallpaper";
        await reply(`🔎 Searching wallpaper...`);
        return await sendWikimedia(sock,from,m,q,`🖼️ Wallpaper: ${q}`);
      }
      if(sub==="anime"||sub==="waifu"){
        try{
          const r=await axios.get(`https://api.waifu.pics/sfw/waifu`,{timeout:15000});
          const buf=await fetchBuffer(r.data.url);
          return await sock.sendMessage(from,{image:buf,caption:`🎌 Anime Waifu`},{quoted:m});
        }catch{ return await sendWikimedia(sock,from,m,"anime girl","🎌 Anime Waifu"); }
      }
      if(sub==="neko"){
        try{
          const r=await axios.get(`https://api.waifu.pics/sfw/neko`,{timeout:15000});
          const buf=await fetchBuffer(r.data.url);
          return await sock.sendMessage(from,{image:buf,caption:`🐱 Neko`},{quoted:m});
        }catch{ return await sendWikimedia(sock,from,m,"neko cat girl","🐱 Neko"); }
      }
      if(sub==="cat"){
        try{
          const r=await axios.get("https://api.thecatapi.com/v1/images/search",{timeout:15000});
          const buf=await fetchBuffer(r.data[0].url);
          return await sock.sendMessage(from,{image:buf,caption:"🐱 Cat"},{quoted:m});
        }catch{ return await sendWikimedia(sock,from,m,"cat","🐱 Cat"); }
      }
      if(sub==="dog"){
        try{
          const r=await axios.get("https://dog.ceo/api/breeds/image/random",{timeout:15000});
          const buf=await fetchBuffer(r.data.message);
          return await sock.sendMessage(from,{image:buf,caption:"🐶 Dog"},{quoted:m});
        }catch{ return await sendWikimedia(sock,from,m,"dog","🐶 Dog"); }
      }
      if(sub==="meme"){
        try{
          const r=await axios.get("https://meme-api.com/gimme",{timeout:15000});
          const buf=await fetchBuffer(r.data.url);
          return await sock.sendMessage(from,{image:buf,caption:r.data.title||"😂 Meme"},{quoted:m});
        }catch{ return await sendWikimedia(sock,from,m,"funny meme","😂 Meme"); }
      }
      if(sub==="quote"){
        try{
          const r=await axios.get("https://dummyjson.com/quotes/random",{timeout:15000});
          const q=r.data;
          const found=await wikimediaSearch("inspirational quote background");
          if(found){
            const buf=await fetchBuffer(found.url);
            return await sock.sendMessage(from,{image:buf,caption:`💬 "${q.quote}"\n- ${q.author}`},{quoted:m});
          }
          const buf=await fetchBuffer(`https://picsum.photos/800/600?random=quote-${Date.now()}`);
          return await sock.sendMessage(from,{image:buf,caption:`💬 "${q.quote}"\n- ${q.author}`},{quoted:m});
        }catch{ return reply("💬 Stay strong, keep pushing."); }
      }
      const categories={ nature:"nature", car:"car", bike:"motorbike", food:"food", football:"football", space:"space", ocean:"ocean", mountain:"mountain", city:"city", flower:"flower", animal:"animal", baby:"baby", couple:"couple", sad:"sad person", happy:"happy person", love:"love couple", dark:"dark aesthetic", aesthetic:"aesthetic", funny:"funny", random:`random ${Date.now()}` };
      if(categories[sub]) return await sendWikimedia(sock,from,m, categories[sub], `🖼️ ${sub}`);
      if(sub==="logo"){
        if(!text) return reply("Usage: .image logo FACELESS");
        // FIXED: Real text image, not QR code
        const buf=await fetchBuffer(`https://dummyimage.com/800x800/000000/ffffff&text=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from,{image:buf,caption:`🔤 Logo for: ${text}`},{quoted:m});
      }
      return reply(`❌ Unknown image.\n${list}`);
    }catch(e){
      console.log("[IMAGE ERROR]", e.message);
      return reply(`❌ Image error: ${String(e.message||e).slice(0,300)}\nTry again.`);
    }
  }
};
