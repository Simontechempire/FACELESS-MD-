const axios = require("axios");
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}
module.exports = {
  name: "image",
  aliases: ["img", "pic", "photo"],
  desc: "30 images in one file - real file, not link",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const list = `🖼️ *IMAGE - 30*\n\n` +
      `1. .image search <name>\n2. .image wallpaper <name>\n3. .image anime\n4. .image waifu\n5. .image neko\n6. .image cat\n7. .image dog\n8. .image meme\n9. .image quote\n10. .image nature\n11. .image car\n12. .image bike\n13. .image food\n14. .image football\n15. .image space\n16. .image ocean\n17. .image mountain\n18. .image city\n19. .image flower\n20. .image animal\n21. .image baby\n22. .image couple\n23. .image sad\n24. .image happy\n25. .image love\n26. .image dark\n27. .image aesthetic\n28. .image funny\n29. .image random\n30. .image logo <text>`;
    if (sub === "list" || sub === "help") return reply(list);

    try {
      // FIX: Use picsum + buffer, not source.unsplash (dead) and not {url:} link
      const sendPicsum = async (seed, cap) => {
        const buf = await fetchBuffer(`https://picsum.photos/800/1000?random=${encodeURIComponent(seed)}`);
        return await sock.sendMessage(from, { image: buf, caption: cap || `🖼️ ${seed}` }, { quoted: m });
      };
      const sendUrlBuf = async (url, cap) => {
        const buf = await fetchBuffer(url);
        return await sock.sendMessage(from, { image: buf, caption: cap || "🖼️ Image" }, { quoted: m });
      };

      if (sub === "search") {
        if (!text) return reply("Usage: .image search cat");
        return await sendPicsum(text, `🖼️ Search: ${text}`);
      }
      if (sub === "wallpaper") return await sendPicsum(text || "wallpaper-nature", `🖼️ Wallpaper: ${text || "nature"}`);
      if (sub === "anime" || sub === "waifu") {
        const r = await axios.get(`https://api.waifu.pics/sfw/waifu`, { timeout: 15000 });
        return await sendUrlBuf(r.data.url, `🎌 Anime Waifu`);
      }
      if (sub === "neko") {
        const r = await axios.get(`https://api.waifu.pics/sfw/neko`, { timeout: 15000 });
        return await sendUrlBuf(r.data.url, `🐱 Neko`);
      }
      if (sub === "cat") {
        const r = await axios.get("https://api.thecatapi.com/v1/images/search", { timeout: 15000 });
        return await sendUrlBuf(r.data[0].url, "🐱 Cat");
      }
      if (sub === "dog") {
        const r = await axios.get("https://dog.ceo/api/breeds/image/random", { timeout: 15000 });
        return await sendUrlBuf(r.data.message, "🐶 Dog");
      }
      if (sub === "meme") {
        const r = await axios.get("https://meme-api.com/gimme", { timeout: 15000 });
        return await sendUrlBuf(r.data.url, r.data.title || "😂 Meme");
      }
      if (sub === "quote") {
        // FIX: quotable.io dead - use dummyjson quotes (free, no key)
        try {
          const r = await axios.get("https://dummyjson.com/quotes/random", { timeout: 15000 });
          const q = r.data;
          const img = await fetchBuffer(`https://picsum.photos/800/600?random=quote-${Date.now()}`);
          return await sock.sendMessage(from, { image: img, caption: `💬 "${q.quote}"\n- ${q.author}` }, { quoted: m });
        } catch {
          return await sendPicsum("quote", "💬 Stay strong, keep pushing.");
        }
      }
      const categories = {
        nature: "nature", car: "car", bike: "motorbike", food: "food", football: "football",
        space: "space", ocean: "ocean", mountain: "mountain", city: "city", flower: "flower",
        animal: "animal", baby: "baby", couple: "couple", sad: "sad", happy: "happy",
        love: "love", dark: "dark", aesthetic: "aesthetic", funny: "funny", random: `random-${Date.now()}`
      };
      if (categories[sub]) return await sendPicsum(categories[sub], `🖼️ ${sub} - ${text || sub}`);
      if (sub === "logo") {
        if (!text) return reply("Usage: .image logo FACELESS");
        const buf = await fetchBuffer(`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(text)}`);
        return await sock.sendMessage(from, { image: buf, caption: `🔤 Logo / QR for: ${text}` }, { quoted: m });
      }
      return reply(`❌ Unknown image.\n${list}`);
    } catch (e) {
      console.log("[IMAGE ERROR]", e.message);
      return reply(`❌ Image error: ${e.message}\nTry again.`);
    }
  }
};
