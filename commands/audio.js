const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { exec } = require("child_process");

function run(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { timeout: 30000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr?.slice(0,300) || err.message));
      else resolve(stdout);
    });
  });
}
async function checkFfmpeg() {
  try { await run("ffmpeg -version"); return true; } catch { return false; }
}
function tmpFile(ext) {
  return path.join(os.tmpdir(), `simon_as_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`);
}

module.exports = {
  name: "audiosticker",
  aliases: ["addaudiosticker", "addaudio", "as", "audios"],
  desc: "30 audio sticker cmds in one file",
  category: "Media",
  ownerOnly: false,

  // Supports BOTH: execute(sock,m,ctx) and execute({sock,m,args...})
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo || {};
    const q = ctxInfo.quotedMessage;

    const list = `🎵 *AUDIO STICKER - 30*\n\n` +
      `HOW IT WORKS:\n` +
      `WhatsApp sticker = NO sound.\n` +
      `So bot sends Sticker + Audio together.\n\n` +
      `1. .audiosticker - Reply to video = Sticker + Audio\n` +
      `2. .audiosticker add - Same as 1\n` +
      `3. .audiosticker sticker - Video to sticker only\n` +
      `4. .audiosticker audio - Video to audio only\n` +
      `5. .audiosticker video - Video with sound\n` +
      `6. .audiosticker extract - Extract audio from video\n` +
      `7. .audiosticker voice - Video audio as voice note\n` +
      `8. .audiosticker hug - Hug sticker + audio\n` +
      `9. .audiosticker pat - Pat sticker + audio\n` +
      `10. .audiosticker slap - Slap sticker + audio\n` +
      `11. .audiosticker dance - Dance sticker + audio\n` +
      `12. .audiosticker love - Love sticker + audio\n` +
      `13. .audiosticker happy - Happy sticker + audio\n` +
      `14. .audiosticker sad - Sad sticker + audio\n` +
      `15. .audiosticker laugh - Laugh sticker + audio\n` +
      `16. .audiosticker cry - Cry sticker + audio\n` +
      `17. .audiosticker hello - Hello sticker + audio\n` +
      `18. .audiosticker bye - Bye sticker + audio\n` +
      `19. .audiosticker birthday - Birthday sticker + audio\n` +
      `20. .audiosticker thankyou - Thanks sticker + audio\n` +
      `21. .audiosticker sorry - Sorry sticker + audio\n` +
      `22. .audiosticker funny - Funny sticker + audio\n` +
      `23. .audiosticker cat - Cat sticker + audio\n` +
      `24. .audiosticker dog - Dog sticker + audio\n` +
      `25. .audiosticker anime - Anime sticker + audio\n` +
      `26. .audiosticker meme - Meme sticker + audio\n` +
      `27. .audiosticker fire - Fire sticker + audio\n` +
      `28. .audiosticker cool - Cool sticker + audio\n` +
      `29. .audiosticker random - Random sticker + audio\n` +
      `30. .audiosticker tts <text> - Text to speech + sticker`;

    if (sub === "list" || sub === "help") return reply(list);

    // ===== REAL HELPERS - ffmpeg conversion =====
    const getVideoBuf = async () => {
      let target = null;
      if (q?.videoMessage) {
        target = { key: { remoteJid: from, id: ctxInfo.stanzaId, participant: ctxInfo.participant }, message: q };
      } else if (m.message?.videoMessage) {
        target = m;
      } else if (q?.imageMessage) {
        target = { key: { remoteJid: from, id: ctxInfo.stanzaId, participant: ctxInfo.participant }, message: q };
      } else if (m.message?.imageMessage) {
        target = m;
      }
      if (!target) return null;
      const buf = await downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
      return Buffer.from(buf);
    };

    // Video buffer -> WebP sticker (512x512, 10 sec max) - REAL sticker format
    const videoToSticker = async (videoBuf) => {
      const hasFfmpeg = await checkFfmpeg();
      if (!hasFfmpeg) throw new Error("ffmpeg not installed on server. Ask host to install ffmpeg, or use .audiosticker audio only.");
      const inFile = tmpFile("mp4"); const outFile = tmpFile("webp");
      fs.writeFileSync(inFile, videoBuf);
      try {
        // Scale to 512, max 10 sec, 15fps, webp animated
        await run(`ffmpeg -y -i "${inFile}" -t 10 -vf "scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white" -c:v libwebp -loop 0 -preset default -an -vsync 0 "${outFile}"`);
        const out = fs.readFileSync(outFile);
        return out;
      } finally { try { fs.unlinkSync(inFile); } catch {} try { fs.unlinkSync(outFile); } catch {} }
    };

    // Video buffer -> Audio buffer (mp4/m4a) - REAL audio extract, not video-as-audio
    const videoToAudio = async (videoBuf) => {
      const hasFfmpeg = await checkFfmpeg();
      if (!hasFfmpeg) throw new Error("ffmpeg not installed on server.");
      const inFile = tmpFile("mp4"); const outFile = tmpFile("m4a");
      fs.writeFileSync(inFile, videoBuf);
      try {
        await run(`ffmpeg -y -i "${inFile}" -t 60 -vn -c:a aac -b:a 128k "${outFile}"`);
        return fs.readFileSync(outFile);
      } finally { try { fs.unlinkSync(inFile); } catch {} try { fs.unlinkSync(outFile); } catch {} }
    };

    // Image buffer -> WebP sticker
    const imageToSticker = async (imgBuf) => {
      const hasFfmpeg = await checkFfmpeg();
      if (!hasFfmpeg) return imgBuf; // If already webp/png, WhatsApp may accept, but best with ffmpeg
      const inFile = tmpFile("jpg"); const outFile = tmpFile("webp");
      fs.writeFileSync(inFile, imgBuf);
      try {
        await run(`ffmpeg -y -i "${inFile}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=white" -c:v libwebp -lossless 0 -q:v 80 "${outFile}"`);
        return fs.readFileSync(outFile);
      } finally { try { fs.unlinkSync(inFile); } catch {} try { fs.unlinkSync(outFile); } catch {} }
    };

    const sendUrlStickerPlusTTS = async (imgUrl, ttsText) => {
      const r = await axios.get(imgUrl, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
      const imgBuf = Buffer.from(r.data);
      const stickerBuf = await imageToSticker(imgBuf);
      await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
      if (ttsText) {
        const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(ttsText)}&tl=en&client=tw-ob`;
        const audioRes = await axios.get(ttsUrl, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
        await sock.sendMessage(from, { audio: Buffer.from(audioRes.data), mimetype: "audio/mp4", ptt: true }, { quoted: m });
      }
    };

    try {
      // 1 & 2. MAIN - Reply to video = Sticker + Audio + Video
      if (sub === "audiosticker" || sub === "add" || sub === "addaudiosticker") {
        const buf = await getVideoBuf();
        if (!buf) return reply(`❌ Reply to a VIDEO with .audiosticker\n\n${list}`);
        await reply("⏳ Making audio sticker...");
        const stickerBuf = await videoToSticker(buf);
        const audioBuf = await videoToAudio(buf);
        await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
        await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
        await sock.sendMessage(from, { video: buf, caption: "🎬 Video with sound" }, { quoted: m });
        return reply("✅ Sticker + Audio + Video sent!");
      }
      // 3. STICKER ONLY
      if (sub === "sticker") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker sticker");
        await reply("⏳ Making sticker...");
        const stickerBuf = await videoToSticker(buf);
        return await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
      }
      // 4. AUDIO ONLY + 6. EXTRACT
      if (sub === "audio" || sub === "extract") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker audio");
        await reply("⏳ Extracting audio...");
        const audioBuf = await videoToAudio(buf);
        return await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: false }, { quoted: m });
      }
      // 5. VIDEO ONLY
      if (sub === "video") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker video");
        return await sock.sendMessage(from, { video: buf, caption: "🎬 Video with sound" }, { quoted: m });
      }
      // 7. VOICE
      if (sub === "voice") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker voice");
        await reply("⏳ Making voice note...");
        const audioBuf = await videoToAudio(buf);
        return await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
      }

      // 8-29. PRESETS - Fixed URLs (Unsplash source is dead, use picsum / waifu / cat / dog APIs)
      const PRESETS = {
        hug: ["https://api.waifu.pics/sfw/hug", "Hug!"],
        pat: ["https://api.waifu.pics/sfw/pat", "Pat pat!"],
        slap: ["https://api.waifu.pics/sfw/slap", "Slap!"],
        dance: ["https://api.waifu.pics/sfw/dance", "Let's dance!"],
        love: ["https://picsum.photos/512/512?random=love", "I love you!"],
        happy: ["https://picsum.photos/512/512?random=happy", "Happy!"],
        sad: ["https://picsum.photos/512/512?random=sad", "So sad"],
        laugh: ["https://picsum.photos/512/512?random=laugh", "Ha ha ha!"],
        cry: ["https://picsum.photos/512/512?random=cry", "Crying"],
        hello: ["https://picsum.photos/512/512?random=hello", "Hello!"],
        bye: ["https://picsum.photos/512/512?random=bye", "Bye bye!"],
        birthday: ["https://picsum.photos/512/512?random=birthday", "Happy Birthday!"],
        thankyou: ["https://picsum.photos/512/512?random=thankyou", "Thank you!"],
        sorry: ["https://picsum.photos/512/512?random=sorry", "Sorry!"],
        funny: ["https://picsum.photos/512/512?random=funny", "So funny!"],
        cat: ["https://api.thecatapi.com/v1/images/search", "Meow!"],
        dog: ["https://dog.ceo/api/breeds/image/random", "Woof!"],
        anime: ["https://api.waifu.pics/sfw/waifu", "Anime!"],
        meme: ["https://meme-api.com/gimme", "Meme!"],
        fire: ["https://picsum.photos/512/512?random=fire", "Fire!"],
        cool: ["https://picsum.photos/512/512?random=cool", "Cool!"],
        random: ["https://picsum.photos/512/512", "Random!"],
      };
      if (PRESETS[sub]) {
        await reply("⏳ Making audio sticker...");
        let imgUrl = PRESETS[sub][0];
        if (imgUrl.includes("thecatapi") || imgUrl.includes("dog.ceo") || imgUrl.includes("waifu.pics") || imgUrl.includes("meme-api")) {
          const r = await axios.get(imgUrl, { timeout: 15000 });
          imgUrl = r.data.url || r.data.message || r.data[0]?.url;
          if (!imgUrl) throw new Error("Could not fetch image from API");
        }
        return await sendUrlStickerPlusTTS(imgUrl, PRESETS[sub][1]);
      }
      // 30. TTS
      if (sub === "tts") {
        if (!text) return reply("Usage: .audiosticker tts Hello");
        return await sendUrlStickerPlusTTS(`https://picsum.photos/512/512?random=${encodeURIComponent(text)}`, text);
      }

      return reply(`❌ Unknown.\n${list}`);
    } catch (e) {
      console.log("[AUDIOSTICKER ERROR]", e.message);
      return reply(`❌ Error: ${e.message}\nTry small video < 10 sec. If error is ffmpeg, tell host to install ffmpeg on Render.`);
    }
  }
};
