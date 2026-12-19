// Commands/ss.js - .ss <link> -> Screenshot website
const axios = require("axios");

module.exports = {
  name: "ss",
  aliases: ["screenshot", "shot", "webss"],
  desc: "Screenshot any website",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    let url = args.join(" ").trim();
    if (!url) return reply("❌ Usage:\n`.ss https://google.com`\n`.ss youtube.com`");

    if (!url.startsWith("http")) url = "https://" + url;

    await reply("📸 Taking screenshot...");
    try {
      // ✅ FREE - No API key, no install
      const ssUrl = `https://image.thum.io/get/width/1200/crop/800/fullpage/${url}`;
      const r = await axios.get(ssUrl, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": "Mozilla/5.0" } });
      const buf = Buffer.from(r.data);

      await sock.sendMessage(from, { image: buf, caption: `📸 Screenshot\n🔗 ${url}` }, { quoted: m });
    } catch (e) {
      return reply("❌ Screenshot fail. Try full link like `https://google.com`");
    }
  }
};
