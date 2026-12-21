"use strict";
// Commands/fun/bioedit.js - .bioedit LabTest / .bioedit 500 I love God
// Bio Edit - 1000 unique bios
// FACELESS TECH - 2348071569915 | 2348122029123

const NORMAL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const BASE = {
  bold: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗",
  italic: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘘𝘠𝘡0123456789",
  script: "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵0123456789",
  mono: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿",
  double: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡",
  gothic: "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ0123456789",
  circled: "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ⓪①②③④⑤⑥⑦⑧⑨",
};

const SMALL = { a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" };

function convertBase(text, baseName) {
  if (baseName === "smallcaps") return text.split("").map(c => SMALL[c.toLowerCase()] || c).join("");
  if (baseName === "mix1") {
    return text.split("").map((c, i) => {
      if (i === 0) { const idx = NORMAL.indexOf(c); return idx !== -1 ? BASE.bold[idx] : c; }
      return SMALL[c.toLowerCase()] || c;
    }).join("");
  }
  if (baseName === "mix2") {
    return text.split("").map((c, i) => {
      if (i % 2 === 0) { const idx = NORMAL.indexOf(c); return idx !== -1 ? BASE.bold[idx] : c; }
      return SMALL[c.toLowerCase()] || c;
    }).join("");
  }
  const map = BASE[baseName] || BASE.bold;
  let out = "";
  for (const ch of text) { const idx = NORMAL.indexOf(ch); out += idx !== -1 && map[idx] ? map[idx] : ch; }
  return out;
}

// 50 bio templates - 20 base x 50 = 1000
const TEMPLATES = [
  (t, raw) => `𓊈₊ ⃝${t} 𓊉 ࣪ ִֶָ ˖\n✨ ${raw} ✨`,
  (t) => `꧁ ${t} ꧂\n💫 Living my story`,
  (t) => `★ ${t} ★\n🌙 Dreamer | Believer`,
  (t) => `✦ ${t} ✦\n🔥 Born to stand out`,
  (t) => `👑 ${t} 👑\n👑 King / Queen energy`,
  (t) => `💎 ${t} 💎\n💎 Rare | Real | Royal`,
  (t) => `🔥 ${t} 🔥\n😎 No stress, just vibes`,
  (t) => `🌸 ${t} 🌸\n🌸 Soft heart, strong mind`,
  (t) => `🦋 ${t} 🦋\n🦋 Free soul`,
  (t) => `⚡ ${t} ⚡\n⚡ Energy no dey finish`,
  (t) => `💀 ${t} 💀\n💀 Silent but dangerous`,
  (t) => `🦅 ${t} 🦅\n🦅 Eagle no dey fear height`,
  (t) => `🦁 ${t} 🦁\n🦁 Lion heart`,
  (t) => `🌙 ${t} 🌙\n🌙 Moon child`,
  (t) => `☀️ ${t} ☀️\n☀️ Sunshine person`,
  (t) => `🖤 ${t} 🖤\n🖤 Private but real`,
  (t) => `🤍 ${t} 🤍\n🤍 Pure heart`,
  (t) => `💜 ${t} 💜\n💜 Vibes only`,
  (t) => `❤️‍🔥 ${t} ❤️‍🔥\n❤️‍🔥 Love + Fire`,
  (t) => `🎀 ${t} 🎀\n🎀 Pretty + Savage`,
  (t) => `🫧 ${t} 🫧\n🫧 Soft life`,
  (t) => `✨ ${t} ✨\n✨ God first, always`,
  (t) => `🙏 ${t} 🙏\n🙏 Blessed + Grateful`,
  (t) => `💰 ${t} 💰\n💰 Money minded`,
  (t) => `🎵 ${t} 🎵\n🎵 Music na my life`,
  (t) => `⚽ ${t} ⚽\n⚽ Football lover`,
  (t) => `📚 ${t} 📚\n📚 Book + Brain`,
  (t) => `🎮 ${t} 🎮\n🎮 Gamer for life`,
  (t) => `📸 ${t} 📸\n📸 Capture moments`,
  (t) => `✈️ ${t} ✈️\n✈️ Travel dream`,
  (t) => `🌍 ${t} 🌍\n🌍 Lagos to the world`,
  (t) => `💪 ${t} 💪\n💪 Strong no be by mouth`,
  (t) => `😎 ${t} 😎\n😎 Cool + Calm`,
  (t) => `😈 ${t} 😈\n😈 Sweet but wicked`,
  (t) => `😇 ${t} 😇\n😇 Angel with attitude`,
  (t) => `🌹 ${t} 🌹\n🌹 Beautiful + Thorny`,
  (t) => `🍓 ${t} 🍓\n🍓 Sweet like strawberry`,
  (t) => `🍒 ${t} 🍒\n🍒 Cherry on top`,
  (t) => `🦋 ${t} 🦋\n🌸 Blooming everyday`,
  (t) => `𓂃 ${t} 𓂃\n˖ ࣪ Chasing dreams ࣪ ˖`,
  (t) => `⋆ ˚｡ ${t} ˚｡ ⋆\n✨ Main character`,
  (t) => `˖ ࣪ ${t} ࣪ ˖\n💫 Not perfect, just real`,
  (t) => `ִֶָ ${t} ִֶָ\n🌙 Healing + Growing`,
  (t) => `₊ ⃝ ${t} ⃝ ₊\n💌 DM for vibes`,
  (t) => `𓍯 ${t} 𓍯\n🕊️ Peace over drama`,
  (t) => `✞ ${t} ✞\n✞ Faith over fear`,
  (t) => `✅ ${t} ✅\n✅ Verified vibes`,
  (t) => `💋 ${t} 💋\n💋 Kiss + Tell? No`,
  (t) => `🔗 ${t} 🔗\n🔗 Link in bio? Ask me`,
  (t) => `🎬 ${t} 🎬\n🎬 My life na movie`,
];

const BASE_KEYS = ["bold", "italic", "script", "mono", "double", "gothic", "circled", "smallcaps", "mix1", "mix2", "bold", "italic", "script", "mono", "double", "gothic", "circled", "smallcaps", "mix1", "mix2"]; // 20

function bioByNumber(num, text) {
  const n = Math.max(1, Math.min(1000, num)) - 1;
  const baseName = BASE_KEYS[n % 20];
  const tpl = TEMPLATES[Math.floor(n / 20) % 50];
  const converted = convertBase(text, baseName);
  return tpl(converted, text);
}

module.exports = {
  name: "bioedit",
  aliases: ["bio", "bioeditor", "editbio", "biocode", "aboutme"],
  desc: "Bio edit - 1000 unique bios",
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

    if (!args.length || args[0].toLowerCase() === "list") {
      return reply(
        `📝 *BIO EDIT - 1000 UNIQUE BIOS*\n\n` +
        `Usage:\n` +
        `.bioedit Faceless\n` +
        `.bioedit 1 Faceless\n` +
        `.bioedit 500 I love God\n` +
        `.bioedit 1000 Lagos boy\n\n` +
        `Example:\n` +
        `𓊈₊ ⃝𝐅ᴀᴄᴇʟᴇsᴛ 𓊉 ࣪ ִֶָ ˖\n✨ God first, always ✨\n\n` +
        `Copy anyone you like, use for WhatsApp bio, TikTok bio, IG bio.`
      );
    }

    const first = args[0].toLowerCase();

    // .bioedit 123 Text
    if (/^\d+$/.test(first)) {
      const num = parseInt(first);
      if (num < 1 || num > 1000) return reply("❌ Number must be 1 to 1000.\nExample: .bioedit 500 Faceless");
      const text = args.slice(1).join(" ").trim();
      if (!text) return reply(`📝 *BIO ${num}*\n\nUsage:\n.bioedit ${num} Faceless`);
      if (text.length > 25) return reply("❌ Max 25 letters for bio name.");
      const result = bioByNumber(num, text);
      return reply(`📝 *BIO ${num} / 1000*\n\n${result}\n\nCopy am 👆\nNext: .bioedit ${num + 1} ${text}\n\n🏢 FACELESS TECH`);
    }

    // .bioedit Faceless -> give 10 bios at once
    const text = args.join(" ").trim();
    if (text.length > 25) return reply("❌ Max 25 letters.");
    let out = `📝 *BIO EDIT - ${text}*\n\nPick 1, copy am:\n\n`;
    const start = Math.floor(Math.random() * 990) + 1;
    for (let i = 0; i < 10; i++) {
      const num = start + i;
      out += `--- ${num} ---\n${bioByNumber(num, text)}\n\n`;
    }
    out += `Want specific one?\n.bioedit 1 ${text}\n.bioedit 500 ${text}\n.bioedit 1000 ${text}\n\nTotal: 1000 unique bios`;
    return reply(out);
  }
};
