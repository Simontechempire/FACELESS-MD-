const axios = require("axios");

module.exports = {
  name: "image",
  aliases: ["img", "pic", "photo"],
  desc: "30 images in one file",
  category: "Media",
  ownerOnly: false,

  execute: async ({ sock, m, args, from, reply }) => {
    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");

    const list = `🖼️ *IMAGE - 30*\n\n` +
      `1. .image search <name>\n2. .image wallpaper <name>\n3. .image anime <name>\n4. .image waifu\n5. .image neko\n6. .image cat\n7. .image dog\n8. .image meme\n9. .image quote\n10. .image nature\n11. .image car\n12. .image bike\n13. .image food\n14. .image football\n15. .image space\n16. .image ocean\n17. .image mountain\n18. .image city\n19. .image flower\n20. .image animal\n21. .image baby\n22. .image couple\n23. .image sad\n24. .image happy\n25. .image love\n26. .image dark\n27. .image aesthetic\n28. .image funny\n29. .image random\n30. .image logo <text>`;

    if (sub === "list" || sub === "help") return reply(list);

    try {
      // Helper: send Unsplash image
      const sendUnsplash = async (query, cap) => {
        return await sock.sendMessage(from, {
          image: { url: `https://source.unsplash.com/800x1000/?${encodeURIComponent(query)}` },
          caption: cap || `🖼️ ${query}`
        }, { quoted: m });
      };

      // 1. SEARCH
      if (sub === "search") {
        if (!text) return reply("Usage: .image search cat");
        return await sendUnsplash(text, `🖼️ Search: ${text}`);
      }
      // 2. WALLPAPER
      if (sub === "wallpaper") return await sendUnsplash(text || "wallpaper nature", `🖼️ Wallpaper: ${text || "nature"}`);
      // 3. ANIME
      if (sub === "anime") {
        const r = await axios.get(`https://api.waifu.pics/sfw/waifu`);
        return await sock.sendMessage(from, { image: { url: r.data.url }, caption: `🎌 Anime Waifu` }, { quoted: m });
      }
      // 4. WAIFU
      if (sub === "waifu") {
        const r = await axios.get(`https://api.waifu.pics/sfw/waifu`);
        return await sock.sendMessage(from, { image: { url: r.data.url }, caption: `🎌 Waifu` }, { quoted: m });
      }
      // 5. NEKO
      if (sub === "neko") {
        const r = await axios.get(`https://api.waifu.pics/sfw/neko`);
        return await sock.sendMessage(from, { image: { url: r.data.url }, caption: `🐱 Neko` }, { quoted: m });
      }
      // 6. CAT
      if (sub === "cat") {
        const r = await axios.get("https://api.thecatapi.com/v1/images/search");
        return await sock.sendMessage(from, { image: { url: r.data[0].url }, caption: "🐱 Cat" }, { quoted: m });
      }
      // 7. DOG
      if (sub === "dog") {
        const r = await axios.get("https://dog.ceo/api/breeds/image/random");
        return await sock.sendMessage(from, { image: { url: r.data.message }, caption: "🐶 Dog" }, { quoted: m });
      }
      // 8. MEME
      if (sub === "meme") {
        const r = await axios.get("https://meme-api.com/gimme");
        return await sock.sendMessage(from, { image: { url: r.data.url }, caption: r.data.title }, { quoted: m });
      }
      // 9. QUOTE - quote image via quotable + text
      if (sub === "quote") {
        const r = await axios.get("https://api.quotable.io/random");
        return await sock.sendMessage(from, { image: { url: `https://source.unsplash.com/800x600/?quote,${encodeURIComponent(r.data.tags?.[0]||"nature")}` }, caption: `💬 "${r.data.content}"\n- ${r.data.author}` }, { quoted: m });
      }
      // 10-29: Unsplash categories
      const categories = {
        nature: "nature", car: "car", bike: "motorbike", food: "food", football: "football",
        space: "space", ocean: "ocean", mountain: "mountain", city: "city", flower: "flower",
        animal: "animal", baby: "baby", couple: "couple", sad: "sad", happy: "happy",
        love: "love", dark: "dark aesthetic", aesthetic: "aesthetic", funny: "funny", random: "random"
      };
      if (categories[sub]) return await sendUnsplash(categories[sub], `🖼️ ${sub}`);

      // 30. LOGO - text logo via API
      if (sub === "logo") {
        if (!text) return reply("Usage: .image logo FACELESS");
        return await sock.sendMessage(from, {
          image: { url: `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(text)}` },
          caption: `🔤 Logo / QR for: ${text}\nUse .tools qr for real QR`
        }, { quoted: m });
      }

      return reply(`❌ Unknown image.\n${list}`);
    } catch (e) {
      console.log("[IMAGE ERROR]", e.message);
      return reply(`❌ Image error: ${e.message}`);
    }
  }
};
