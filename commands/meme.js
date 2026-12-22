"use strict";
// Commands/meme.js - Reply to photo + .meme top text | bottom text
// .meme When she says | I am fine
// .meme Me waiting for alert

const sharp = require("sharp");

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function wrap(text, max = 18) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) { lines.push(line.trim()); line = w; }
    else line += " " + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.slice(0, 3);
}

module.exports = {
  name: "meme",
  aliases: ["mememaker", "meme2"],
  desc: "Make meme from photo",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const quoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const hasImage = !!quoted?.imageMessage;
    const input = args.join(" ").trim();

    if (!hasImage || !input) {
      return reply(
        `😂 *MEME MAKER*\n\n` +
        `Reply to a photo:\n.meme top text | bottom text\n\n` +
        `Example:\n.meme When she says | I am fine\n\n` +
        `One line:\n.meme Me waiting for alert`
      );
    }

    const [topRaw, bottomRaw] = input.split("|").map(s => s.trim());
    const top = (topRaw || "").toUpperCase();
    const bottom = (bottomRaw || "").toUpperCase();

    try {
      const buf = await sock.downloadMediaMessage({ key: m.key, message: quoted });
      const meta = await sharp(buf).metadata();
      const W = meta.width || 600;
      const H = meta.height || 600;

      const topLines = top ? wrap(top) : [];
      const bottomLines = bottom ? wrap(bottom) : [];

      const fontSize = Math.floor(W / 13);
      const topSvg = topLines.map((l, i) => `<text x="${W / 2}" y="${50 + i * (fontSize + 8)}" text-anchor="middle" font-family="Arial Black, Arial" font-size="${fontSize}" font-weight="900" fill="white" stroke="black" stroke-width="5">${esc(l)}</text>`).join("");
      const bottomSvg = bottomLines.map((l, i) => `<text x="${W / 2}" y="${H - 20 - (bottomLines.length - 1 - i) * (fontSize + 8)}" text-anchor="middle" font-family="Arial Black, Arial" font-size="${fontSize}" font-weight="900" fill="white" stroke="black" stroke-width="5">${esc(l)}</text>`).join("");

      const overlay = Buffer.from(`<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${topSvg}${bottomSvg}</svg>`);
      const out = await sharp(buf).composite([{ input: overlay, top: 0, left: 0 }]).jpeg().toBuffer();

      await sock.sendMessage(from, { image: out, caption: `😂 *MEME*\nTop: ${top}\nBottom: ${bottom}` }, { quoted: m });
    } catch (e) {
      return reply(`❌ Meme failed.\n${e.message}`);
    }
  }
};
