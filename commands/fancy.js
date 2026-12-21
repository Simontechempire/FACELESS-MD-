"use strict";
// Commands/fun/fancy.js - .fancy Faceless
// Fancy text generator - many styles
// FACELESS TECH - 2348071569915 | 2348122029123

const styles = {
  bold: { a: "𝐚", map: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗" },
  italic: { map: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡0123456789" },
  boldItalic: { map: "𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁0123456789" },
  script: { map: "𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵0123456789" },
  mono: { map: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿" },
  double: { map: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡" },
  gothic: { map: "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ0123456789" },
  circled: { map: "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ⓪①②③④⑤⑥⑦⑧⑨" },
  squared: { map: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉0123456789" },
};

const normal = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function convert(text, mapStr) {
  let out = "";
  for (const ch of text) {
    const idx = normal.indexOf(ch);
    if (idx !== -1 && mapStr[idx]) out += mapStr[idx];
    else out += ch;
  }
  return out;
}

function fancyAll(text) {
  return [
    `1. 𝐁𝐨𝐥𝐝: ${convert(text, styles.bold.map)}`,
    `2. 𝘐𝘵𝘢𝘭𝘪𝘤: ${convert(text, styles.italic.map)}`,
    `3. 𝑩𝒐𝒍𝒅 𝑰𝒕𝒂𝒍𝒊𝒄: ${convert(text, styles.boldItalic.map)}`,
    `4. 𝒮𝒸𝓇𝒾𝓅𝓉: ${convert(text, styles.script.map)}`,
    `5. 𝙼𝚘𝚗𝚘: ${convert(text, styles.mono.map)}`,
    `6. 𝔻𝕠𝕦𝕓𝕝𝕖: ${convert(text, styles.double.map)}`,
    `7. 𝔊𝔬𝔱𝔥𝔦𝔠: ${convert(text, styles.gothic.map)}`,
    `8. Ⓒⓘⓡⓒⓛⓔⓓ: ${convert(text, styles.circled.map)}`,
    `9. 🅂🅀🅄🄰🅁🄴🄳: ${convert(text, styles.squared.map)}`,
    `10. Sᴍᴀʟʟ Cᴀᴘs: ${text.toUpperCase().replace(/[A-Z]/g, c => "ABCDEFGHIJKLMNOPQRSTUVWXYZ".includes(c) ? "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ"["ABCDEFGHIJKLMNOPQRSTUVWXYZ".indexOf(c)] || c : c)}`,
    `11. Upside Down: ${text.split("").reverse().join("").replace(/[a-z]/g, c => "ɐqɔpǝɟɓɥᴉɾʞlɯuodbɹsʇnʌʍxʎz"["abcdefghijklmnopqrstuvwxyz".indexOf(c)] || c)}`,
    `12. ~Strikethrough~: ${text.split("").join("̶") + "̶"}`,
    `13. Wavy: ${text.split("").join("̰")}`,
    `14. 🔥 Fire: 🔥 ${text.toUpperCase()} 🔥`,
    `15. ✨ Sparkle: ✨ ${text} ✨`,
  ].join("\n\n");
}

module.exports = {
  name: "fancy",
  aliases: ["fancytext", "font", "fonts", "stylish", "style"],
  desc: "Make fancy text - many styles",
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
    if (!text) {
      return reply(
        `✨ *FANCY TEXT*\n\n` +
        `Usage:\n` +
        `.fancy Faceless\n` +
        `.fancy I love you\n` +
        `.fancy Lagos boy\n\n` +
        `Bot go give you 15 styles, copy anyone you like.`
      );
    }

    if (text.length > 30) {
      return reply("❌ Text too long. Max 30 letters.\nExample: .fancy Faceless");
    }

    return reply(`✨ *FANCY - ${text}*\n\n${fancyAll(text)}\n\n🏢 FACELESS TECH`);
  }
};
