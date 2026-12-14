const fs = require("fs");
const axios = require("axios");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }

module.exports = {
  name: "tools",
  aliases: ["tool", "utils"],
  desc: "30 tools in one file",
  category: "Tools",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, sender, reply, config, isOwner }) => {
    const sub = (args[0]||"list").toLowerCase();
    const rest = args.slice(1);
    const text = rest.join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};

    const list = `🛠️ *TOOLS - 30*\n\n1. .tools qr <text> - Make QR\n2. .tools shorten <link> - Short link\n3. .tools translate <text> - Translate\n4. .tools calc 2+2 - Calculator\n5. .tools weather Lagos - Weather\n6. .tools screenshot <link> - Screenshot site\n7. .tools whois <domain> - Domain info\n8. .tools ip <ip> - IP info\n9. .tools password - Random password\n10. .tools uuid - Random UUID\n11. .tools base64 <text> - Encode\n12. .tools unbase64 <code> - Decode\n13. .tools binary <text> - To binary\n14. .tools reverse <text> - Reverse text\n15. .tools upper <text> - UPPERCASE\n16. .tools lower <text> - lowercase\n17. .tools count <text> - Count chars\n18. .tools time - Current time\n19. .tools date - Current date\n20. .tools currency 100 USD to NGN\n21. .tools dictionary <word> - Meaning\n22. .tools bible John 3:16 - Bible verse\n23. .tools news - Latest news\n24. .tools joke - Joke\n25. .tools quote - Quote\n26. .tools meme - Meme\n27. .tools sticker - Image to sticker\n28. .tools toimg - Sticker to image\n29. .tools download <link> - Download media\n30. .tools poll <question> | opt1 | opt2 - Poll`;

    if(sub==="list"||sub==="help") return reply(list);

    try{
      // 1. QR
      if(sub==="qr"){ if(!text) return reply("Usage: .tools qr Hello"); return await sock.sendMessage(from,{ image:{ url:`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(text)}` }, caption:`QR for: ${text}` },{ quoted:m }); }
      // 2. SHORTEN
      if(sub==="shorten"){ if(!text) return reply("Usage: .tools shorten https://..."); const r=await axios.get(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(text)}`); return reply(`🔗 Short: ${r.data}`); }
      // 3. TRANSLATE (MyMemory free API)
      if(sub==="translate"){ if(!text) return reply("Usage: .tools translate Hello"); const r=await axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|fr`); return reply(`🌍 ${r.data.responseData.translatedText}`); }
      // 4. CALC
      if(sub==="calc"){ if(!text) return reply("Usage: .tools calc 2+2*3"); if(!/^[0-9+\-*/(). ]+$/.test(text)) return reply("❌ Only numbers + - * /"); return reply(`🧮 ${text} = ${eval(text)}`); }
      // 5. WEATHER
      if(sub==="weather"){ const city=text||"Lagos"; const r=await axios.get(`https://wttr.in/${encodeURIComponent(city)}?format=%C+%t+%h+%w`); return reply(`🌤️ Weather in ${city}:\n${r.data}`); }
      // 6. SCREENSHOT
      if(sub==="screenshot"){ if(!text) return reply("Usage: .tools screenshot https://google.com"); return await sock.sendMessage(from,{ image:{ url:`https://image.thum.io/get/width/800/${text}` }, caption:`Screenshot: ${text}` },{ quoted:m }); }
      // 7. WHOIS
      if(sub==="whois"){ if(!text) return reply("Usage: .tools whois google.com"); const r=await axios.get(`https://who-dat.net/api/v1/whois?domain=${text}`); return reply(`🌐 ${JSON.stringify(r.data).slice(0,2000)}`); }
      // 8. IP
      if(sub==="ip"){ if(!text) return reply("Usage: .tools ip 8.8.8.8"); const r=await axios.get(`http://ip-api.com/json/${text}`); return reply(`🌍 IP: ${r.data.query}\nCountry: ${r.data.country}\nCity: ${r.data.city}\nISP: ${r.data.isp}`); }
      // 9. PASSWORD
      if(sub==="password"){ const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%"; let p=""; for(let i=0;i<12;i++) p+=chars[Math.floor(Math.random()*chars.length)]; return reply(`🔑 Password: ${p}`); }
      // 10. UUID
      if(sub==="uuid"){ return reply(`🆔 UUID: ${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}-${Math.random().toString(36).slice(2,10)}`); }
      // 11. BASE64
      if(sub==="base64"){ return reply(`🔐 Base64:\n${Buffer.from(text).toString("base64")}`); }
      // 12. UNBASE64
      if(sub==="unbase64"){ return reply(`🔓 Decoded:\n${Buffer.from(text,"base64").toString("utf8")}`); }
      // 13. BINARY
      if(sub==="binary"){ return reply(text.split("").map(c=>c.charCodeAt(0).toString(2).padStart(8,"0")).join(" ")); }
      // 14. REVERSE
      if(sub==="reverse"){ return reply(text.split("").reverse().join("")); }
      // 15. UPPER
      if(sub==="upper"){ return reply(text.toUpperCase()); }
      // 16. LOWER
      if(sub==="lower"){ return reply(text.toLowerCase()); }
      // 17. COUNT
      if(sub==="count"){ return reply(`🔢 Chars: ${text.length}\nWords: ${text.split(/\s+/).length}\nLines: ${text.split("\n").length}`); }
      // 18. TIME
      if(sub==="time"){ return reply(`⏰ Time: ${new Date().toLocaleTimeString()}\nDate: ${new Date().toLocaleDateString()}`); }
      // 19. DATE
      if(sub==="date"){ return reply(`📅 ${new Date().toDateString()}`); }
      // 20. CURRENCY
      if(sub==="currency"){ const parts=text.split(" "); const amt=parts[0], fromC=parts[1], toC=parts[3]; const r=await axios.get(`https://api.exchangerate-api.com/v4/latest/${fromC}`); const rate=r.data.rates[toC]; return reply(`💱 ${amt} ${fromC} = ${(amt*rate).toFixed(2)} ${toC}`); }
      // 21. DICTIONARY
      if(sub==="dictionary"){ const r=await axios.get(`https://api.dictionaryapi.dev/api/v2/entries/en/${text}`); const d=r.data[0]; return reply(`📖 ${d.word}\n${d.meanings[0].definitions[0].definition}`); }
      // 22. BIBLE
      if(sub==="bible"){ const r=await axios.get(`https://bible-api.com/${encodeURIComponent(text)}`); return reply(`📖 ${r.data.reference}\n\n${r.data.text}`); }
      // 23. NEWS
      if(sub==="news"){ return reply(`📰 Latest News:\nCheck https://news.google.com for latest news.`); }
      // 24. JOKE
      if(sub==="joke"){ const r=await axios.get("https://official-joke-api.appspot.com/random_joke"); return reply(`😂 ${r.data.setup}\n\n${r.data.punchline}`); }
      // 25. QUOTE
      if(sub==="quote"){ const r=await axios.get("https://api.quotable.io/random"); return reply(`💬 "${r.data.content}"\n- ${r.data.author}`); }
      // 26. MEME
      if(sub==="meme"){ const r=await axios.get("https://meme-api.com/gimme"); return await sock.sendMessage(from,{ image:{ url:r.data.url }, caption:r.data.title },{ quoted:m }); }
      // 27. STICKER - reply to image
      if(sub==="sticker"){
        const q=ctx.quotedMessage; let target=null;
        if(m.message?.imageMessage) target=m; else if(q?.imageMessage) target={ key:{ remoteJid:from, id:ctx.stanzaId, participant:ctx.participant }, message:q };
        if(!target) return reply("Reply to an image with .tools sticker");
        const { downloadMediaMessage } = require("@whiskeysockets/baileys");
        const buf=await downloadMediaMessage(target,"buffer",{},{ logger:sock.logger, reuploadRequest:sock.updateMediaMessage });
        return await sock.sendMessage(from,{ sticker: Buffer.from(buf) },{ quoted:m });
      }
      // 28. TOIMG - sticker to image
      if(sub==="toimg"){
        const q=ctx.quotedMessage; let target=null;
        if(m.message?.stickerMessage) target=m; else if(q?.stickerMessage) target={ key:{ remoteJid:from, id:ctx.stanzaId, participant:ctx.participant }, message:q };
        if(!target) return reply("Reply to a sticker with .tools toimg");
        const { downloadMediaMessage } = require("@whiskeysockets/baileys");
        const buf=await downloadMediaMessage(target,"buffer",{},{ logger:sock.logger, reuploadRequest:sock.updateMediaMessage });
        return await sock.sendMessage(from,{ image: Buffer.from(buf) },{ quoted:m });
      }
      // 29. DOWNLOAD
      if(sub==="download"){ if(!text) return reply("Usage: .tools download <image link>"); return await sock.sendMessage(from,{ image:{ url:text }, caption:"Downloaded" },{ quoted:m }); }
      // 30. POLL
      if(sub==="poll"){
        const parts=text.split("|").map(s=>s.trim()); if(parts.length<3) return reply("Usage: .tools poll Question | Opt1 | Opt2");
        return await sock.sendMessage(from,{ poll:{ name:parts[0], values:parts.slice(1), selectableCount:1 } });
      }
      return reply(`❌ Unknown tool.\n${list}`);
    }catch(e){ console.log("[TOOLS ERROR]",e.message); return reply(`❌ Tool error: ${e.message}`); }
  }
};
