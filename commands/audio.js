const axios = require("axios");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

module.exports = {
  name: "audiosticker",
  aliases: ["addaudiosticker", "addaudio", "as", "audios"],
  desc: "30 audio sticker cmds in one file",
  category: "Media",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};
    const q = ctx.quotedMessage;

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

    try {
      // Helper: get video buffer from reply or own message
      const getVideoBuf = async () => {
        let target = null;
        if (q?.videoMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant }, message: q };
        else if (m.message?.videoMessage) target = m;
        else if (q?.stickerMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant }, message: q };
        if (!target) return null;
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
        return Buffer.from(buf);
      };

      // Helper: send sticker + audio together
      const sendStickerPlusAudio = async (stickerBuf, audioBuf, caption) => {
        await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
        if (audioBuf) {
          await sock.sendMessage(from, { audio: audioBuf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
        }
        if (caption) await reply(caption);
      };

      // Helper: sticker from URL + TTS audio
      const sendUrlStickerPlusTTS = async (imgUrl, ttsText) => {
        const r = await axios.get(imgUrl, { responseType: "arraybuffer" });
        const stickerBuf = Buffer.from(r.data);
        await sock.sendMessage(from, { sticker: stickerBuf }, { quoted: m });
        if (ttsText) {
          await sock.sendMessage(from, { audio: { url: `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(ttsText)}&tl=en&client=tw-ob` }, mimetype: "audio/mp4", ptt: true }, { quoted: m });
        }
      };

      // 1 & 2. MAIN - Reply to video = Sticker + Audio + Video
      if (sub === "audiosticker" || sub === "add" || sub === "addaudiosticker") {
        const buf = await getVideoBuf();
        if (!buf) return reply(`❌ Reply to a VIDEO with .audiosticker\n\n${list}`);
        await reply("⏳ Making audio sticker...");
        await sock.sendMessage(from, { sticker: buf }, { quoted: m });
        await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
        await sock.sendMessage(from, { video: buf, caption: "🎬 Video with sound" }, { quoted: m });
        return reply("✅ Sticker + Audio + Video sent!");
      }
      // 3. STICKER ONLY
      if (sub === "sticker") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker sticker");
        return await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      // 4. AUDIO ONLY
      if (sub === "audio" || sub === "extract") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker audio");
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: false }, { quoted: m });
      }
      // 5. VIDEO ONLY
      if (sub === "video") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker video");
        return await sock.sendMessage(from, { video: buf, caption: "🎬 Video with sound" }, { quoted: m });
      }
      // 6. EXTRACT (same as audio)
      // 7. VOICE
      if (sub === "voice") {
        const buf = await getVideoBuf();
        if (!buf) return reply("❌ Reply to video with .audiosticker voice");
        return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mp4", ptt: true }, { quoted: m });
      }
      // 8-29. PRESET STICKER + TTS AUDIO
      const PRESETS = {
        hug: ["https://api.waifu.pics/sfw/hug", "Hug!"],
        pat: ["https://api.waifu.pics/sfw/pat", "Pat pat!"],
        slap: ["https://api.waifu.pics/sfw/slap", "Slap!"],
        dance: ["https://api.waifu.pics/sfw/dance", "Let's dance!"],
        love: ["https://source.unsplash.com/512x512/?love", "I love you!"],
        happy: ["https://source.unsplash.com/512x512/?happy", "Happy!"],
        sad: ["https://source.unsplash.com/512x512/?sad", "So sad"],
        laugh: ["https://source.unsplash.com/512x512/?laugh", "Ha ha ha!"],
        cry: ["https://source.unsplash.com/512x512/?cry", "Crying"],
        hello: ["https://source.unsplash.com/512x512/?hello", "Hello!"],
        bye: ["https://source.unsplash.com/512x512/?bye", "Bye bye!"],
        birthday: ["https://source.unsplash.com/512x512/?birthday", "Happy Birthday!"],
        thankyou: ["https://source.unsplash.com/512x512/?thankyou", "Thank you!"],
        sorry: ["https://source.unsplash.com/512x512/?sorry", "Sorry!"],
        funny: ["https://source.unsplash.com/512x512/?funny", "So funny!"],
        cat: ["https://api.thecatapi.com/v1/images/search", "Meow!"],
        dog: ["https://dog.ceo/api/breeds/image/random", "Woof!"],
        anime: ["https://api.waifu.pics/sfw/waifu", "Anime!"],
        meme: ["https://meme-api.com/gimme", "Meme!"],
        fire: ["https://source.unsplash.com/512x512/?fire", "Fire!"],
        cool: ["https://source.unsplash.com/512x512/?cool", "Cool!"],
        random: ["https://source.unsplash.com/512x512/?random", "Random!"],
      };
      if (PRESETS[sub]) {
        await reply("⏳ Making audio sticker...");
        let imgUrl = PRESETS[sub][0];
        // APIs that return JSON with url
        if (imgUrl.includes("thecatapi") || imgUrl.includes("dog.ceo") || imgUrl.includes("waifu.pics") || imgUrl.includes("meme-api")) {
          const r = await axios.get(imgUrl);
          imgUrl = r.data.url || r.data.message || r.data[0]?.url;
        }
        return await sendUrlStickerPlusTTS(imgUrl, PRESETS[sub][1]);
      }
      // 30. TTS
      if (sub === "tts") {
        if (!text) return reply("Usage: .audiosticker tts Hello");
        // Sticker = text image via Unsplash, Audio = TTS
        return await sendUrlStickerPlusTTS(`https://source.unsplash.com/512x512/?${encodeURIComponent(text)}`, text);
      }

      return reply(`❌ Unknown.\n${list}`);
    } catch (e) {
      console.log("[AUDIOSTICKER ERROR]", e.message);
      return reply(`❌ Error: ${e.message}\nTry small video < 10 sec`);
    }
  }
};
