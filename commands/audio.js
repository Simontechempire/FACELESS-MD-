// Commands/audiosticker.js - FIXED 30 in 1 - No crash
const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { exec } = require("child_process");

function run(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || err.message).slice(0, 300)));
      else resolve(stdout);
    });
  });
}
let _ffmpeg = null;
async function checkFfmpeg() {
  if (_ffmpeg !== null) return _ffmpeg;
  try { await run("ffmpeg -version"); _ffmpeg = true; } catch { _ffmpeg = false; }
  return _ffmpeg;
}
function tmpFile(ext) {
  return path.join(os.tmpdir(), `as_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`);
}
function clean(f){ try{ if(f && fs.existsSync(f)) fs.unlinkSync(f); }catch{} }

module.exports = {
  name: "audiosticker",
  aliases: ["addaudiosticker", "addaudio", "as", "audios"],
  desc: "30 audio sticker cmds in one file",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    // ✅ FIX 1: If no arg + reply to video = MAIN, not list
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.videoMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
    const q = ctxInfo.quotedMessage;
    const hasMedia = !!(m.message?.videoMessage || m.message?.imageMessage || q?.videoMessage || q?.imageMessage);

    let sub = (args[0] || "").toLowerCase();
    if (!sub && hasMedia) sub = "add"; // <-- main fix
    if (!sub) sub = "list";
    const text = args.slice(1).join(" ");

    const list = `🎵 *AUDIO STICKER - 30*\n\nWhatsApp sticker = NO sound.\nBot sends Sticker + Audio together.\n\n` +
    `1. .audiosticker - Reply to video = Sticker + Audio\n2. .audiosticker add - Same as 1\n3. .audiosticker sticker - Video to sticker only\n4. .audiosticker audio - Video to audio only\n5. .audiosticker video - Video with sound\n6. .audiosticker extract - Extract audio\n7. .audiosticker voice - As voice note\n8. .audiosticker hug\n9. .audiosticker pat\n10. .audiosticker slap\n11. .audiosticker dance\n12. .audiosticker love\n13. .audiosticker happy\n14. .audiosticker sad\n15. .audiosticker laugh\n16. .audiosticker cry\n17. .audiosticker hello\n18. .audiosticker bye\n19. .audiosticker birthday\n20. .audiosticker thankyou\n21. .audiosticker sorry\n22. .audiosticker funny\n23. .audiosticker cat\n24. .audiosticker dog\n25. .audiosticker anime\n26. .audiosticker meme\n27. .audiosticker fire\n28. .audiosticker cool\n29. .audiosticker random\n30. .audiosticker tts <text>`;

    if (sub === "list" || sub === "help") return reply(list);

    // ✅ FIX 2: Correct quoted download - use m.quoted if loader get am, else build from contextInfo
    const getVideoBuf = async () => {
      let target = null, isImage = false;
      if (m.message?.videoMessage) target = m;
      else if (m.message?.imageMessage) { target = m; isImage = true; }
      else if (q?.videoMessage) target = { key: { remoteJid: from, id: ctxInfo.stanzaId, participant: ctxInfo.participant, fromMe: false }, message: q };
      else if (q?.imageMessage) { target = { key: { remoteJid: from, id: ctxInfo.stanzaId, participant: ctxInfo.participant, fromMe: false }, message: q }; isImage = true; }
      else if (m.quoted?.message?.videoMessage) target = m.quoted;
      else if (m.quoted?.message?.imageMessage) { target = m.quoted; isImage = true; }
      if (!target) return null;
      const buf = await downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" } });
      return { buf: Buffer.from(buf), isImage };
    };

    const videoToSticker = async (videoBuf) => {
      if (!await checkFfmpeg()) throw new Error("ffmpeg not installed on server. Use .audiosticker audio for now, or tell host to install ffmpeg.");
      const inF = tmpFile("mp4"), outF = tmpFile("webp");
      fs.writeFileSync(inF, videoBuf);
      try {
        await run(`ffmpeg -y -i "${inF}" -t 10 -vf "scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white" -c:v libwebp -loop 0 -preset default -an -vsync 0 "${outF}"`);
        return fs.readFileSync(outF);
      } finally { clean(inF); clean(outF); }
    };
    const videoToAudio = async (videoBuf) => {
      if (!await checkFfmpeg()) throw new Error("ffmpeg not installed on server.");
      const inF = tmpFile("mp4"), outF = tmpFile("m4a");
      fs.writeFileSync(inF, videoBuf);
      try { await run(`ffmpeg -y -i "${inF}" -t 60 -vn -c:a aac -b:a 128k "${outF}"`); return fs.readFileSync(outF); }
      finally { clean(inF); clean(outF); }
    };
    const imageToSticker = async (imgBuf) => {
      if (!await checkFfmpeg()) return imgBuf;
      const inF = tmpFile("jpg"), outF = tmpFile("webp");
      fs.writeFileSync(inF, imgBuf);
      try { await run(`ffmpeg -y -i "${inF}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white" -c:v libwebp -q:v 80 "${outF}"`); return fs.readFileSync(outF); }
      finally { clean(inF); clean(outF); }
    };
    const sendUrlStickerPlusTTS = async (imgUrl, ttsText) => {
      const r = await axios.get(imgUrl, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
      const stickerBuf = await imageToSticker(Buffer.from(r.data));
      await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
      if (ttsText) {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(ttsText)}&tl=en&client=tw-ob`;
        const ar = await axios.get(ttsUrl, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
        await sock.sendMessage(from, { audio: Buffer.from(ar.data), mimetype: "audio/mp4", ptt: true }, { quoted: m });
      }
    };

    try {
      if (sub === "add" || sub === "audiosticker" || sub === "addaudiosticker") {
        const got = await getVideoBuf();
        if (!got) return reply(`❌ Reply to a VIDEO with .audiosticker\n\n${list}`);
        await reply("⏳ Making audio sticker...");
        if (got.isImage) {
          const s = await imageToSticker(got.buf);
          return await sock.sendMessage(from, { sticker: s }, { quoted: m });
        }
        const stickerBuf = await videoToSticker(got.buf);
        const audioBuf = await videoToAudio(got.buf);
        await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
        await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
        return reply("✅ Sticker + Audio sent!");
      }
      if (sub === "sticker") {
        const got = await getVideoBuf(); if (!got) return reply("❌ Reply to video with .audiosticker sticker");
        const s = got.isImage ? await imageToSticker(got.buf) : await videoToSticker(got.buf);
        return await sock.sendMessage(from, { sticker: s }, { quoted: m });
      }
      if (sub === "audio" || sub === "extract") {
        const got = await getVideoBuf(); if (!got || got.isImage) return reply("❌ Reply to video with .audiosticker audio");
        const audioBuf = await videoToAudio(got.buf);
        return await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: false }, { quoted: m });
      }
      if (sub === "video") {
        const got = await getVideoBuf(); if (!got) return reply("❌ Reply to video with .audiosticker video");
        return await sock.sendMessage(from, { video: got.buf, caption: "🎬 Video with sound" }, { quoted: m });
      }
      if (sub === "voice") {
        const got = await getVideoBuf(); if (!got || got.isImage) return reply("❌ Reply to video with .audiosticker voice");
        const audioBuf = await videoToAudio(got.buf);
        return await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
      }

      const PRESETS = {
        hug: ["https://api.waifu.pics/sfw/hug", "Hug!"], pat: ["https://api.waifu.pics/sfw/pat", "Pat pat!"],
        slap: ["https://api.waifu.pics/sfw/slap", "Slap!"], dance: ["https://api.waifu.pics/sfw/dance", "Let's dance!"],
        love: ["https://picsum.photos/512/512?random=love", "I love you!"], happy: ["https://picsum.photos/512/512?random=happy", "Happy!"],
        sad: ["https://picsum.photos/512/512?random=sad", "So sad"], laugh: ["https://picsum.photos/512/512?random=laugh", "Ha ha ha!"],
        cry: ["https://picsum.photos/512/512?random=cry", "Crying"], hello: ["https://picsum.photos/512/512?random=hello", "Hello!"],
        bye: ["https://picsum.photos/512/512?random=bye", "Bye bye!"], birthday: ["https://picsum.photos/512/512?random=birthday", "Happy Birthday!"],
        thankyou: ["https://picsum.photos/512/512?random=thankyou", "Thank you!"], sorry: ["https://picsum.photos/512/512?random=sorry", "Sorry!"],
        funny: ["https://picsum.photos/512/512?random=funny", "So funny!"],
        cat: ["https://api.thecatapi.com/v1/images/search", "Meow!"], dog: ["https://dog.ceo/api/breeds/image/random", "Woof!"],
        anime: ["https://api.waifu.pics/sfw/waifu", "Anime!"], meme: ["https://meme-api.com/gimme", "Meme!"],
        fire: ["https://picsum.photos/512/512?random=fire", "Fire!"], cool: ["https://picsum.photos/512/512?random=cool", "Cool!"],
        random: ["https://picsum.photos/512/512", "Random!"],
      };
      if (PRESETS[sub]) {
        await reply("⏳ Making audio sticker...");
        let imgUrl = PRESETS[sub][0];
        // ✅ FIX 3: Each API get different JSON shape
        if (imgUrl.includes("thecatapi")) {
          const r = await axios.get(imgUrl, { timeout: 15000 }); imgUrl = r.data?.[0]?.url;
        } else if (imgUrl.includes("dog.ceo")) {
          const r = await axios.get(imgUrl, { timeout: 15000 }); imgUrl = r.data?.message;
        } else if (imgUrl.includes("waifu.pics")) {
          const r = await axios.get(imgUrl, { timeout: 15000 }); imgUrl = r.data?.url;
        } else if (imgUrl.includes("meme-api")) {
          const r = await axios.get(imgUrl, { timeout: 15000 }); imgUrl = r.data?.url;
        }
        if (!imgUrl) throw new Error("Could not fetch image");
        return await sendUrlStickerPlusTTS(imgUrl, PRESETS[sub][1]);
      }
      if (sub === "tts") {
        if (!text && !args.join(" ")) return reply("Usage: .audiosticker tts Hello");
        const ttsText = text || args.join(" ");
        // If user type .as tts Hello, args[0]=tts, text = Hello - handled. If .as tts alone, use args[1..]
        return await sendUrlStickerPlusTTS(`https://picsum.photos/512/512?random=${encodeURIComponent(ttsText)}`, ttsText);
      }
      return reply(`❌ Unknown.\n${list}`);
    } catch (e) {
      console.log("[AUDIOSTICKER ERROR]", e.message);
      return reply(`❌ Error: ${e.message}\nTry video < 10 sec.`);
    }
  }
};
