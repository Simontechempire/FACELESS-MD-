"use strict";
// Commands/fun/font2.js - .font2 Faceless
// Font 2 - Script Fancy

const normal = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const map2 = "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵0123456789";

function convert(text) {
  let out = "";
  for (const ch of text) {
    const idx = normal.indexOf(ch);
    out += idx !== -1 ? map2[idx] : ch;
  }
  return out;
}

module.exports = {
  name: "font2",
  aliases: ["f2"],
  desc: "Font 2 - Script",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const text = args.join(" ").trim();
    if (!text) return reply(`✍️ *FONT 2 - SCRIPT*\n\nUsage:\n.font2 Faceless\n.font2 I love you`);
    if (text.length > 30) return reply("❌ Max 30 letters.");
    return reply(`✍️ *FONT 2*\n\n${convert(text)}\n\n🏢 FACELESS TECH`);
  }
};
