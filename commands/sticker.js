const axios = require("axios");

module.exports = {
  name: "sticker",
  aliases: ["s", "stk", "stickers"],
  desc: "30 stickers in one file",
  category: "Media",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};

    const list = `😎 *STICKER - 30*\n\n` +
      `1. .sticker - Reply to image = sticker\n` +
      `2. .sticker meme - Meme sticker\n` +
      `3. .sticker cat - Cat sticker\n` +
      `4. .sticker dog - Dog sticker\n` +
      `5. .sticker anime - Anime sticker\n` +
      `6. .sticker waifu - Waifu sticker\n` +
      `7. .sticker happy - Happy sticker\n` +
      `8. .sticker sad - Sad sticker\n` +
      `9. .sticker love - Love sticker\n` +
      `10. .sticker angry - Angry sticker\n` +
      `11. .sticker laugh - Laugh sticker\n` +
      `12. .sticker cry - Cry sticker\n` +
      `13. .sticker hug - Hug sticker\n` +
      `14. .sticker pat - Pat sticker\n` +
      `15. .sticker dance - Dance sticker\n` +
      `16. .sticker hello - Hello sticker\n` +
      `17. .sticker bye - Bye sticker\n` +
      `18. .sticker goodmorning - Morning sticker\n` +
      `19. .sticker goodnight - Night sticker\n` +
      `20. .sticker birthday - Birthday sticker\n` +
      `21. .sticker congratulations - Congrats sticker\n` +
      `22. .sticker thankyou - Thanks sticker\n` +
      `23. .sticker sorry - Sorry sticker\n` +
      `24. .sticker funny - Funny sticker\n` +
      `25. .sticker cool - Cool sticker\n` +
      `26. .sticker fire - Fire sticker\n` +
      `27. .sticker crown - Crown sticker\n` +
      `28. .sticker flower - Flower sticker\n` +
      `29. .sticker food - Food sticker\n` +
      `30. .sticker random - Random sticker`;

    if (sub === "list" || sub === "help") return reply(list);

    try {
      const sendStickerFromUrl = async (url, cap) => {
        const r = await axios.get(url, { responseType: "arraybuffer" });
        return await sock.sendMessage(from, { sticker: Buffer.from(r.data) }, { quoted: m });
      };

      const sendStickerFromUnsplash = async (query) => {
        return await sendStickerFromUrl(`https://source.unsplash.com/512x512/?${encodeURIComponent(query)}`);
      };

      // 1. DEFAULT - Reply to image / video = sticker
      if (sub === "sticker" || sub === "s" || !args.length) {
        // Called as .sticker with no sub = convert
      }

      // If user typed .sticker alone (no sub) OR .sticker <image>
      // Our loader passes sub as first arg, so .sticker alone -> sub = "list", already handled
      // So handle convert when sub is not in list below:
      const stickerMap = {
        meme: async () => { const r = await axios.get("https://meme-api.com/gimme"); return await sendStickerFromUrl(r.data.url); },
        cat: async () => { const r = await axios.get("https://api.thecatapi.com/v1/images/search"); return await sendStickerFromUrl(r.data[0].url); },
        dog: async () => { const r = await axios.get("https://dog.ceo/api/breeds/image/random"); return await sendStickerFromUrl(r.data.message); },
        anime: async () => { const r = await axios.get("https://api.waifu.pics/sfw/waifu"); return await sendStickerFromUrl(r.data.url); },
        waifu: async () => { const r = await axios.get("https://api.waifu.pics/sfw/waifu"); return await sendStickerFromUrl(r.data.url); },
        happy: async () => sendStickerFromUnsplash("happy smile"),
        sad: async () => sendStickerFromUnsplash("sad crying"),
        love: async () => sendStickerFromUnsplash("love heart"),
        angry: async () => sendStickerFromUnsplash("angry"),
        laugh: async () => sendStickerFromUnsplash("laugh funny"),
        cry: async () => sendStickerFromUnsplash("cry sad"),
        hug: async () => { const r = await axios.get("https://api.waifu.pics/sfw/hug"); return await sendStickerFromUrl(r.data.url); },
        pat: async () => { const r = await axios.get("https://api.waifu.pics/sfw/pat"); return await sendStickerFromUrl(r.data.url); },
        dance: async () => { const r = await axios.get("https://api.waifu.pics/sfw/dance"); return await sendStickerFromUrl(r.data.url); },
        hello: async () => sendStickerFromUnsplash("hello wave"),
        bye: async () => sendStickerFromUnsplash("bye wave"),
        goodmorning: async () => sendStickerFromUnsplash("good morning sunrise"),
        goodnight: async () => sendStickerFromUnsplash("good night moon"),
        birthday: async () => sendStickerFromUnsplash("birthday cake"),
        congratulations: async () => sendStickerFromUnsplash("congratulations celebration"),
        thankyou: async () => sendStickerFromUnsplash("thank you"),
        sorry: async () => sendStickerFromUnsplash("sorry apology"),
        funny: async () => sendStickerFromUnsplash("funny meme"),
        cool: async () => sendStickerFromUnsplash("cool sunglasses"),
        fire: async () => sendStickerFromUnsplash("fire flame"),
        crown: async () => sendStickerFromUnsplash("crown king"),
        flower: async () => sendStickerFromUnsplash("flower rose"),
        food: async () => sendStickerFromUnsplash("food pizza"),
        random: async () => sendStickerFromUnsplash("random"),
      };

      if (stickerMap[sub]) {
        await reply("⏳ Making sticker...");
        return await stickerMap[sub]();
      }

      // FALLBACK: If sub is not a sticker name, treat as convert - reply to image
      // This handles .sticker when user replies to image and types .sticker
      // Your loader may call this file with no args, so we try convert:
      let target = null;
      const q = ctx.quotedMessage;
      if (m.message?.imageMessage) target = m;
      else if (q?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant }, message: q };
      else if (m.message?.videoMessage) target = m;
      else if (q?.videoMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant }, message: q };

      if (target) {
        const { downloadMediaMessage } = require("@whiskeysockets/baileys");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
        return await sock.sendMessage(from, { sticker: Buffer.from(buf) }, { quoted: m });
      }

      return reply(`❌ Unknown sticker.\n${list}\n\nOr reply to an image with .sticker`);
    } catch (e) {
      console.log("[STICKER ERROR]", e.message);
      return reply(`❌ Sticker error: ${e.message}`);
    }
  }
};
