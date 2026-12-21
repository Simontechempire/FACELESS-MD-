"use strict";
// Commands/fun/font1.js - .font1 Faceless
// Font 1 - Bold Fancy

const normal = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const map1 = "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗";

function convert(text) {
  let out = "";
  for (const ch of text) {
    const idx = normal.indexOf(ch);
    out += idx !== -1 ? map1[idx] : ch;
  }
  return out;
}

module.exports = {
  name: "font1",
  aliases: ["f1"],
  desc: "Font 1 - Bold",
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
    if (!text) return reply(`✍️ *FONT 1 - BOLD*\n\nUsage:\n.font1 Faceless\n.font1 I love you`);
    if (text.length > 30) return reply("❌ Max 30 letters.");
    return reply(`✍️ *FONT 1*\n\n${convert(text)}\n\n🏢 FACELESS TECH`);
  }
};
