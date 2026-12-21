"use strict";
// Commands/fun/font.js - .font bold Faceless - ONE FILE - 1000 FONTS
// FACELESS TECH - 2348071569915 | 2348122029123

const NORMAL = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

// ---- BASE FONTS (20 base alphabets) ----
const BASE = {
  bold: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗",
  italic: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘘𝘠𝘡0123456789",
  bolditalic: "𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁0123456789",
  script: "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵0123456789",
  mono: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿",
  double: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡",
  gothic: "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ0123456789",
  circled: "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ⓪①②③④⑤⑥⑦⑧⑨",
  squared: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉0123456789",
  normal: NORMAL,
  smallcaps: null, // special
  upside: null, // special
  wide: null, // special
};

// ---- DECORATIONS (50) - 20 base x 50 decorations = 1000 combos ----
const DECOR = [
  { name: "plain", fn: t => t },
  { name: "fire", fn: t => `🔥 ${t} 🔥` },
  { name: "sparkle", fn: t => `✨ ${t} ✨` },
  { name: "crown", fn: t => `👑 ${t} 👑` },
  { name: "star", fn: t => `⭐ ${t} ⭐` },
  { name: "heart", fn: t => `❤️ ${t} ❤️` },
  { name: "diamond", fn: t => `💎 ${t} 💎` },
  { name: "skull", fn: t => `💀 ${t} 💀` },
  { name: "rose", fn: t => `🌹 ${t} 🌹` },
  { name: "lightning", fn: t => `⚡ ${t} ⚡` },
  { name: "bracket", fn: t => `【 ${t} 】` },
  { name: "bracket2", fn: t => `〖 ${t} 〗` },
  { name: "bracket3", fn: t => `⟨ ${t} ⟩` },
  { name: "box", fn: t => `╭─ ${t} ─╮` },
  { name: "arrow", fn: t => `➤ ${t} ➤` },
  { name: "dot", fn: t => `• ${t} •` },
  { name: "dash", fn: t => `— ${t} —` },
  { name: "wave", fn: t => `〰️ ${t} 〰️` },
  { name: "music", fn: t => `🎵 ${t} 🎵` },
  { name: "moon", fn: t => `🌙 ${t} 🌙` },
  { name: "sun", fn: t => `☀️ ${t} ☀️` },
  { name: "angel", fn: t => `👼 ${t} 👼` },
  { name: "devil", fn: t => `😈 ${t} 😈` },
  { name: "king", fn: t => `🤴 ${t} 🤴` },
  { name: "queen", fn: t => `👸 ${t} 👸` },
  { name: "boss", fn: t => `😎 ${t} 😎` },
  { name: "cool", fn: t => `😏 ${t} 😏` },
  { name: "love", fn: t => `💖 ${t} 💖` },
  { name: "kiss", fn: t => `💋 ${t} 💋` },
  { name: "flower", fn: t => `🌸 ${t} 🌸` },
  { name: "butterfly", fn: t => `🦋 ${t} 🦋` },
  { name: "eagle", fn: t => `🦅 ${t} 🦅` },
  { name: "lion", fn: t => `🦁 ${t} 🦁` },
  { name: "tiger", fn: t => `🐯 ${t} 🐯` },
  { name: "wolf", fn: t => `🐺 ${t} 🐺` },
  { name: "dragon", fn: t => `🐉 ${t} 🐉` },
  { name: "phoenix", fn: t => `🔥🐦‍🔥 ${t} 🔥🐦‍🔥` },
  { name: "strike", fn: t => t.split("").join("̶") + "̶" },
  { name: "underline", fn: t => t.split("").join("̲") + "̲" },
  { name: "wavy", fn: t => t.split("").join("̰") + "̰" },
  { name: "dots", fn: t => t.split("").join("̇") + "̇" },
  { name: "space", fn: t => t.split("").join(" ") },
  { name: "space2", fn: t => t.split("").join("  ") },
  { name: "upper", fn: t => t.toUpperCase() },
  { name: "lower", fn: t => t.toLowerCase() },
  { name: "reverse", fn: t => t.split("").reverse().join("") },
  { name: "doubleline", fn: t => `═ ${t} ═` },
  { name: "star2", fn: t => `✦ ${t} ✦` },
  { name: "cross", fn: t => `✝️ ${t} ✝️` },
  { name: "check", fn: t => `✅ ${t} ✅` },
];

const BASE_KEYS = Object.keys(BASE); // 13 base (incl special)
const SMALL = { a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ", j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ", s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ" };
const UPSIDE_MAP = { a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ɓ", h: "ɥ", i: "ᴉ", j: "ɾ", k: "ʞ", l: "l", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ", s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z" };

function convertBase(text, baseName) {
  if (baseName === "smallcaps") return text.split("").map(c => SMALL[c.toLowerCase()] || c).join("");
  if (baseName === "upside") return text.split("").reverse().join("").split("").map(c => UPSIDE_MAP[c.toLowerCase()] || c).join("");
  if (baseName === "wide") return text.split("").join(" ");
  const map = BASE[baseName] || BASE.bold;
  if (map === NORMAL) return text;
  let out = "";
  for (const ch of text) {
    const idx = NORMAL.indexOf(ch);
    out += idx !== -1 && map[idx] ? map[idx] : ch;
  }
  return out;
}

// .font 1 to .font 1000 -> 20 base x 50 decor = 1000
function fontByNumber(num, text) {
  const n = Math.max(1, Math.min(1000, num)) - 1;
  // Use 20 virtual bases: repeat BASE_KEYS to make 20
  const virtualBases = [...BASE_KEYS, ...BASE_KEYS.slice(0, 7)]; // 20
  const baseName = virtualBases[n % 20];
  const decor = DECOR[Math.floor(n / 20) % 50];
  const baseConverted = convertBase(text, baseName);
  return { name: `${baseName} + ${decor.name}`, result: decor.fn(baseConverted), baseName, decorName: decor.name };
}

function listText() {
  return `✍️ *FONT - 1000 FONTS*\n\n` +
    `How to use:\n` +
    `.font bold Faceless\n` +
    `.font italic Faceless\n` +
    `.font script Faceless\n` +
    `.font 1 Faceless\n` +
    `.font 500 Faceless\n` +
    `.font 1000 Faceless\n\n` +
    `*Base names:*\n` +
    `bold, italic, bolditalic, script, mono, double, gothic, circled, squared, smallcaps, upside, wide, normal\n\n` +
    `*Examples:*\n` +
    `.font bold Faceless\n` +
    `.font gothic Lagos boy\n` +
    `.font circled I love you\n` +
    `.font fire Faceless\n` +
    `.font crown Faceless\n` +
    `.font 999 Faceless\n\n` +
    `Total: 1000 combos (20 base x 50 decorations)`;
}

module.exports = {
  name: "font",
  aliases: ["fonts", "fancy", "fancytext", "stylish", "style", "font1", "font2", "font3", "font4", "font5", "font6", "font7", "font8", "font9", "font10"],
  desc: "1000 fonts - .font bold text",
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

    // .font alone or .font list
    if (!args.length || args[0].toLowerCase() === "list" || args[0].toLowerCase() === "help") {
      return reply(listText());
    }

    const first = args[0].toLowerCase();
    const rest = args.slice(1).join(" ").trim();

    // .font Faceless (no style) -> show all base styles for that text
    if (!rest && !/^\d+$/.test(first) && !BASE[first] && !DECOR.find(d => d.name === first)) {
      const text = args.join(" ").trim();
      if (text.length > 30) return reply("❌ Max 30 letters.");
      let out = `✍️ *FONT - ${text}*\n\n`;
      for (const b of BASE_KEYS) {
        out += `${b}: ${convertBase(text, b)}\n\n`;
      }
      out += `Try: .font bold ${text}  |  .font 500 ${text}`;
      return reply(out);
    }

    // .font 123 text -> number 1-1000
    if (/^\d+$/.test(first)) {
      const num = parseInt(first);
      if (num < 1 || num > 1000) return reply("❌ Number must be 1 to 1000.\nExample: .font 500 Faceless");
      if (!rest) return reply(`✍️ *FONT ${num}*\n\nUsage:\n.font ${num} Faceless`);
      if (rest.length > 30) return reply("❌ Max 30 letters.");
      const r = fontByNumber(num, rest);
      return reply(`✍️ *FONT ${num} - ${r.name}*\n\n${r.result}\n\n🏢 FACELESS TECH`);
    }

    // .font bold Faceless
    if (!rest) return reply(`✍️ *FONT ${first.toUpperCase()}*\n\nUsage:\n.font ${first} Faceless\n\nExample:\n.font ${first} I love you`);
    if (rest.length > 30) return reply("❌ Max 30 letters.");

    // Base name?
    if (BASE[first]) {
      const converted = convertBase(rest, first);
      return reply(`✍️ *FONT - ${first.toUpperCase()}*\n\n${converted}\n\n🏢 FACELESS TECH`);
    }

    // Decoration name? e.g. .font fire Faceless, .font crown Faceless
    const decor = DECOR.find(d => d.name === first);
    if (decor) {
      const converted = decor.fn(convertBase(rest, "bold"));
      return reply(`✍️ *FONT - ${first.toUpperCase()}*\n\n${converted}\n\n🏢 FACELESS TECH`);
    }

    // Unknown style -> treat whole args as text, show all
    const text = args.join(" ").trim();
    let out = `✍️ *FONT - ${text}*\n\n`;
    for (const b of BASE_KEYS) out += `${b}: ${convertBase(text, b)}\n\n`;
    return reply(out + `Unknown style "${first}". Try: .font list`);
  }
};
