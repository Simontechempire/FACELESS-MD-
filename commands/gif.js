"use strict";
// Commands/gif.js - .gif <search> OR reply to video + .gif
// .gif funny cat
// .gif happy birthday
// Reply to video + .gif = convert to gif

const axios = require("axios");

module.exports = {
  name: "gif",
  aliases: ["giphy", "tenor"],
  desc: "Search gif or convert video to gif",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const quoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const query = args.join(" ").trim();

    // 1. Reply to video = convert to gif
    if (quoted?.videoMessage) {
      try {
        await reply("🎞️ Converting to gif...");
        const buf = await sock.downloadMediaMessage({ key: m.key, message: quoted });
        await sock.sendMessage(from, { video: buf, gifPlayback: true, caption: `🎞️ *GIF*` }, { quoted: m });
        return;
      } catch (e) { return reply(`❌ Gif convert failed.\n${e.message}`); }
    }

    // 2. Search gif
    if (!query) {
      return reply(`🎞️ *GIF*\n\nUsage:\n.gif funny cat\n.gif happy birthday\n\nOr reply to a video:\n.gif`);
    }

    try {
      await reply(`🎞️ Searching gif: *${query}*...`);
      // Tenor public search
      const r = await axios.get("https://g.tenor.com/v1/search", {
        params: { q: query, key: "LIVDSRZULELA", limit: 10, media_filter: "gif" },
        timeout: 20000
      });
      const results = r.data?.results || [];
      if (!results.length) throw new Error("No gif found");

      const pick = results[Math.floor(Math.random() * results.length)];
      const url = pick?.media_formats?.gif?.url || pick?.media_formats?.mp4?.url;
      if (!url) throw new Error("No gif url");

      const vid = await axios.get(url, { responseType: "arraybuffer", timeout: 30000 });
      await sock.sendMessage(from, { video: Buffer.from(vid.data), gifPlayback: true, caption: `🎞️ *${query}*` }, { quoted: m });
    } catch (e) {
      return reply(`❌ Gif failed.\n${e.message}\n\nTry: .gif funny cat`);
    }
  }
};
