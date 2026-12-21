"use strict";
// Commands/fun/nameedit.js - .nameedit LabTest
// Name Edit + Unique Code Editor - 1000 unique codes
// Example: 𓊈₊ ⃝𝐋ᴀʙ፝֟₊𝐓ᴇsᴛ 𓊉 ࣪ ִֶָ ˖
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

// 20 base styles - mixed bold + smallcaps like your example: 𝐋ᴀʙ
function convertBase(text, baseName) {
  if (baseName === "smallcaps") return text.split("").map(c => SMALL[c.toLowerCase()] || c).join("");
  if (baseName === "mix1") {
    // Like your example: 𝐋ᴀʙ - First letter bold, rest smallcaps
    return text.split("").map((c, i) => {
      if (i === 0) {
        const idx = NORMAL.indexOf(c);
        return idx !== -1 ? BASE.bold[idx] : c;
      }
      return SMALL[c.toLowerCase()] || c;
    }).join("");
  }
  if (baseName === "mix2") {
    // 𝐋ᴀʙ + dot: 𝐋ᴀʙ፝֟
    return text.split("").map((c, i) => {
      if (i === 0) { const idx = NORMAL.indexOf(c); return idx !== -1 ? BASE.bold[idx] : c; }
      return (SMALL[c.toLowerCase()] || c) + (i % 2 === 0 ? "፝֟" : "");
    }).join("");
  }
  if (baseName === "mix3") {
    // Alternating bold / smallcaps
    return text.split("").map((c, i) => {
      if (i % 2 === 0) { const idx = NORMAL.indexOf(c); return idx !== -1 ? BASE.bold[idx] : c; }
      return SMALL[c.toLowerCase()] || c;
    }).join("");
  }
  if (baseName === "mix4") {
    // Bold + 𓊈 style dots
    return text.split("").map((c) => {
      const idx = NORMAL.indexOf(c);
      return (idx !== -1 ? BASE.bold[idx] : c) + "₊";
    }).join("");
  }
  const map = BASE[baseName] || BASE.bold;
  let out = "";
  for (const ch of text) { const idx = NORMAL.indexOf(ch); out += idx !== -1 && map[idx] ? map[idx] : ch; }
  return out;
}

// 50 unique wrappers - like 𓊈₊ ⃝ ... 𓊉 ࣪ ִֶָ ˖
const WRAPPERS = [
  (t) => `𓊈₊ ⃝${t} 𓊉 ࣪ ִֶָ ˖`,
  (t) => `𓊈₊ ${t} 𓊉`,
  (t) => `꧁ ${t} ꧂`,
  (t) => `꧁༒ ${t} ༒꧂`,
  (t) => `★ ${t} ★`,
  (t) => `☆ ${t} ☆`,
  (t) => `✦ ${t} ✦`,
  (t) => `✧ ${t} ✧`,
  (t) => `⟨ ${t} ⟩`,
  (t) => `⟪ ${t} ⟫`,
  (t) => `〖 ${t} 〗`,
  (t) => `【 ${t} 】`,
  (t) => `『 ${t} 』`,
  (t) => `「 ${t} 」`,
  (t) => `‹ ${t} ›`,
  (t) => `« ${t} »`,
  (t) => `— ${t} —`,
  (t) => `• ${t} •`,
  (t) => `◦ ${t} ◦`,
  (t) => `❀ ${t} ❀`,
  (t) => `✿ ${t} ✿`,
  (t) => `🌸 ${t} 🌸`,
  (t) => `🦋 ${t} 🦋`,
  (t) => `👑 ${t} 👑`,
  (t) => `💎 ${t} 💎`,
  (t) => `🔥 ${t} 🔥`,
  (t) => `⚡ ${t} ⚡`,
  (t) => `💀 ${t} 💀`,
  (t) => `🦅 ${t} 🦅`,
  (t) => `🦁 ${t} 🦁`,
  (t) => `𓆩 ${t} 𓆪`,
  (t) => `𓊈 ${t} 𓊉`,
  (t) => `⋆ ˚｡ ${t} ˚｡ ⋆`,
  (t) => `˖ ࣪ ${t} ࣪ ˖`,
  (t) => `ִֶָ ${t} ִֶָ`,
  (t) => `₊ ⃝ ${t} ⃝ ₊`,
  (t) => `𓍯 ${t} 𓍯`,
  (t) => `✞ ${t} ✞`,
  (t) => `☠️ ${t} ☠️`,
  (t) => `🖤 ${t} 🖤`,
  (t) => `🤍 ${t} 🤍`,
  (t) => `💜 ${t} 💜`,
  (t) => `💙 ${t} 💙`,
  (t) => `❤️‍🔥 ${t} ❤️‍🔥`,
  (t) => `🌙 ${t} 🌙`,
  (t) => `⭐ ${t} ⭐`,
  (t) => `✨ ${t} ✨`,
  (t) => `🎀 ${t} 🎀`,
  (t) => `🫧 ${t} 🫧`,
  (t) => `𓂃 ${t} 𓂃`,
];

const BASE_KEYS = ["bold", "italic", "script", "mono", "double", "gothic", "circled", "smallcaps", "mix1", "mix2", "mix3", "mix4", "bold", "italic", "script", "mono", "double", "gothic", "circled", "smallcaps"]; // 20

function nameByNumber(num, text) {
  const n = Math.max(1, Math.min(1000, num)) - 1;
  const baseName = BASE_KEYS[n % 20];
  const wrapper = WRAPPERS[Math.floor(n / 20) % 50];
  const converted = convertBase(text, baseName);
  return wrapper(converted);
}

module.exports = {
  name: "nameedit",
  aliases: ["name", "nameeditor", "unique", "nickname", "nick", "editname", "uniquecode", "codeedit"],
  desc: "Name edit + unique code - 1000 styles",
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
        `✍️ *NAME EDIT - 1000 UNIQUE CODES*\n\n` +
        `Usage:\n` +
        `.nameedit LabTest\n` +
        `.nameedit 1 LabTest\n` +
        `.nameedit 500 Faceless\n` +
        `.nameedit 1000 Lagos\n\n` +
        `Example:\n` +
        `𓊈₊ ⃝𝐋ᴀʙ፝֟₊𝐓ᴇsᴛ 𓊉 ࣪ ִֶָ ˖\n\n` +
        `Copy anyone you like, use for WhatsApp name, game name, bio.`
      );
    }

    const first = args[0].toLowerCase();

    // .nameedit 123 Text -> single unique code 1-1000
    if (/^\d+$/.test(first)) {
      const num = parseInt(first);
      if (num < 1 || num > 1000) return reply("❌ Number must be 1 to 1000.\nExample: .nameedit 500 LabTest");
      const text = args.slice(1).join(" ").replace(/\s+/g, "").trim();
      if (!text) return reply(`✍️ *NAME ${num}*\n\nUsage:\n.nameedit ${num} LabTest`);
      if (text.length > 15) return reply("❌ Max 15 letters for name. Example: .nameedit 500 LabTest");
      const result = nameByNumber(num, text);
      return reply(`✍️ *NAME ${num} / 1000*\n\n${result}\n\nCopy am 👆\nNext: .nameedit ${num + 1} ${text}\n\n🏢 FACELESS TECH`);
    }

    // .nameedit LabTest -> give 20 unique codes at once
    const text = args.join(" ").replace(/\s+/g, "").trim();
    if (!text) return reply(`✍️ *NAME EDIT*\n\nUsage:\n.nameedit LabTest`);
    if (text.length > 15) return reply("❌ Max 15 letters for name.");

    let out = `✍️ *NAME EDIT - ${text}*\n\nPick 1, copy am:\n\n`;
    // Give 20 random unique codes, so message no too long
    const start = Math.floor(Math.random() * 980) + 1;
    for (let i = 0; i < 20; i++) {
      const num = start + i;
      out += `${num}. ${nameByNumber(num, text)}\n\n`;
    }
    out += `Want specific one?\n.nameedit 1 ${text}\n.nameedit 500 ${text}\n.nameedit 1000 ${text}\n\nTotal: 1000 unique codes`;
    return reply(out);
  }
};
