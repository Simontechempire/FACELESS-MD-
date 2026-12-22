"use strict";
// Commands/fakechat.js - .fakechat Name | message | reply
// Sends fake WhatsApp chat screenshot as image

const sharp = require("sharp");

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function wrapText(text, max = 32) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > max) { lines.push(line.trim()); line = w; }
    else line += " " + w;
  }
  if (line.trim()) lines.push(line.trim());
  return lines.slice(0, 6);
}

module.exports = {
  name: "fakechat",
  aliases: ["fake", "fakechatmaker", "fchat"],
  desc: "Make fake WhatsApp chat screenshot",
  category: "Fun",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const input = args.join(" ").trim();
    if (!input || !input.includes("|")) {
      return reply(
        `💬 *FAKE CHAT MAKER*\n\n` +
        `Usage:\n.fakechat Name | your message\n\n` +
        `Example:\n.fakechat Ada | I miss you so much\n\n` +
        `With reply:\n.fakechat Ada | I miss you | I miss you too`
      );
    }

    const [nameRaw, msg1Raw, msg2Raw] = input.split("|").map(s => s.trim());
    const name = nameRaw || "Contact";
    const msg1 = msg1Raw || "Hello";
    const msg2 = msg2Raw || "";
    const time = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const initial = (name[0] || "C").toUpperCase();

    const lines1 = wrapText(msg1);
    const lines2 = msg2 ? wrapText(msg2) : [];
    const h1 = 30 + lines1.length * 24 + 18;
    const h2 = msg2 ? 30 + lines2.length * 24 + 18 : 0;

    const bubble1 = lines1.map((l, i) => `<text x="30" y="${110 + i * 24}" font-family="Arial" font-size="22" fill="#111b21">${esc(l)}</text>`).join("");
    const bubble2 = lines2.map((l, i) => `<text x="430" y="${110 + h1 + 20 + i * 24}" font-family="Arial" font-size="22" fill="#111b21">${esc(l)}</text>`).join("");

    const svg = `
    <svg width="750" height="650" xmlns="http://www.w3.org/2000/svg">
      <rect width="750" height="650" fill="#ece5dd"/>
      <rect width="750" height="85" fill="#075e54"/>
      <circle cx="55" cy="42" r="26" fill="#cfd8dc"/>
      <text x="55" y="52" text-anchor="middle" font-family="Arial" font-size="28" font-weight="bold" fill="#075e54">${esc(initial)}</text>
      <text x="95" y="38" font-family="Arial" font-size="24" font-weight="bold" fill="white">${esc(name)}</text>
      <text x="95" y="62" font-family="Arial" font-size="16" fill="#d9fdd3">online</text>
      <text x="700" y="48" text-anchor="end" font-family="Arial" font-size="18" fill="white">9:41</text>
      <rect x="18" y="100" width="360" height="${h1}" rx="12" fill="white"/>
      <text x="340" y="${100 + h1 - 8}" font-family="Arial" font-size="14" fill="#667781">${time} ✓✓</text>
      ${bubble1}
      ${msg2 ? `<rect x="372" y="${100 + h1 + 10}" width="360" height="${h2}" rx="12" fill="#d9fdd3"/><text x="700" y="${100 + h1 + 10 + h2 - 8}" text-anchor="end" font-family="Arial" font-size="14" fill="#667781">${time} ✓✓</text>${bubble2}` : ""}
      <rect y="580" width="750" height="70" fill="white"/>
      <rect x="20" y="595" width="620" height="40" rx="20" fill="#f0f2f5"/>
      <text x="40" y="622" font-family="Arial" font-size="18" fill="#8696a0">Message</text>
      <circle cx="695" cy="615" r="24" fill="#00a884"/>
      <text x="695" y="622" text-anchor="middle" font-family="Arial" font-size="20" fill="white">➤</text>
    </svg>`;

    try {
      const png = await sharp(Buffer.from(svg)).png().toBuffer();
      await sock.sendMessage(from, { image: png, caption: `💬 *FAKE CHAT*\n👤 ${name}\n\nMade with .fakechat` }, { quoted: m });
    } catch (e) {
      return reply(`❌ Fake chat failed.\n${e.message}`);
    }
  }
};
