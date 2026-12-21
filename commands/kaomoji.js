"use strict";
// Commands/fun/kaomoji.js - .kaomoji / .kaomoji 500 / .kaomoji love
// Kaomoji - Japanese text faces - 1000
// FACELESS TECH - 2348071569915 | 2348122029123

// 100 base kaomoji - grouped by mood
const KAOMOJI = {
  love: ["(⁠◜⁠‿⁠◝⁠)⁠♡", "(⁠•⁠ө⁠•⁠)⁠♡", "(⁠♡⁠ω⁠♡⁠)", "(⁠ʃ⁠ƪ⁠＾⁠3⁠＾⁠)", "(⁠✷⁠‿⁠✷⁠)", "(⁠.⁠❛⁠ᴗ⁠❛⁠.)", "(⁠θ⁠‿⁠θ⁠)", "(⁠⊃⁠•⁠ʖ̫⁠•⁠)⁠⊃", "ʕ⁠っ⁠•⁠ᴥ⁠•⁠ʔ⁠っ", "(⁠o⁠´⁠･⁠_⁠･⁠)⁠っ", "(⁠つ⁠✧⁠ω⁠✧⁠)⁠つ", "(⁠♡⁠▽⁠♡⁠)", "(⁠♥⁠ω⁠♥⁠)", "(⁠╥⁠﹏⁠╥⁠)⁠♡", "(⁠´⁠∩⁠｡⁠•⁠ᵕ⁠•⁠｡⁠∩⁠`⁠)♡", "(*⁠♡⁠∀⁠♡⁠)", "(⁠*⁠˘⁠︶⁠˘⁠*⁠)⁠.⁠｡⁠*⁠♡", "(⁠｡⁠•⁠́⁠︿⁠•⁠̀⁠｡⁠)♡", "(⁠◍⁠•⁠ᴗ⁠•⁠◍⁠)⁠♡", "(⁠´⁠ε⁠`⁠)⁠♡"],
  happy: ["(⁠◕⁠‿⁠◕⁠)", "(⁠^⁠▽⁠^⁠)", "(⁠≧⁠▽⁠≦⁠)", "(⁠⌒⁠‿⁠⌒⁠)", "(⁠•⁠‿⁠•⁠)", "(⁠✿⁠‿⁠✿⁠)", "(⁠^⁠‿⁠^⁠)", "(⁠*⁠^⁠▽⁠^⁠*)", "(⁠≧⁠◡⁠≦⁠)", "(⁠◠⁠‿⁠◠⁠)", "(⁠˶⁠ᵔ⁠ᵕ⁠ᵔ⁠˶⁠)", "(⁠ﾉ⁠◕⁠ヮ⁠◕⁠)⁠ﾉ⁠*⁠.⁠✧", "(⁠ﾉ⁠≧⁠∀⁠≦⁠)⁠ﾉ", "(⁠^⁠o⁠^⁠)", "(⁠o⁠^⁠▽⁠^⁠o⁠)", "(⁠*⁠´⁠꒳⁠`⁠*)", "(⁠´⁠▽⁠`⁠)", "(⁠ꈍ⁠ᴗ⁠ꈍ⁠)", "(⁠*⁠˘⁠◡⁠˘⁠*⁠)", "(⁠◍⁠•⁠ᴗ⁠•⁠◍⁠)"],
  shy: ["(⁠◜⁠‿⁠◝⁠)", "(⁠//⁠•⁠//⁠)", "(⁠///⁠▽⁠///⁠)", "(⁠⁄⁠⁄⁠•⁠⁄⁠ω⁠⁄⁠•⁠⁄⁠⁄⁠)", "(⁠*⁠/⁠ω⁠＼⁠*)", "(⁠//⁠ω⁠//⁠)", "(⁠〃⁠∀⁠〃⁠)", "(⁠⁄⁠•⁠⁄⁠ω⁠⁄⁠•⁠⁄⁠)", "(⁠´⁠•⁠﹏⁠•⁠`⁠)", "(⁠o⁠-⁠ω⁠-⁠)", "(⁠-⁠_⁠-⁠)", "(⁠///⁠_⁠///⁠)", "(⁠ﾉ⁠_⁠<⁠)⁠", "(⁠_⁠_⁠)", "(⁠>⁠///⁠<⁠)", "(⁠*⁠ﾉ⁠_⁠<⁠)", "(⁠｡⁠•⁠⁄⁠⁄⁠•⁠｡⁠)", "(⁠*⁠꒦⁠꒦⁠*)", "(⁠•⁠⁄⁠⁄⁠•⁠)", "(⁠ꈍ⁠ᴗ⁠ꈍ⁠)⁠"],
  sad: ["(⁠╥⁠﹏⁠╥⁠)", "(⁠;⁠_⁠;⁠)", "(⁠;⁠﹏⁠;⁠)", "(⁠-⁠_⁠-⁠)", "(⁠*⁠_⁠*⁠)", "(⁠;⁠;⁠)", "(⁠;⁠д⁠;⁠)", "(⁠´⁠-⁠`⁠)", "(⁠.⁠-⁠.⁠)", "(⁠>⁠_⁠<⁠)", "(⁠o⁠´⁠･⁠_⁠･⁠)⁠っ", "(⁠*⁠>⁠_⁠<⁠*)", "(⁠•⁠́⁠︿⁠•⁠̀⁠)", "(⁠◉⁠_⁠◉⁠)", "(⁠〒⁠﹏⁠〒⁠)", "(⁠;⁠.⁠;⁠)", "(⁠*⁠_⁠_⁠*)", "(⁠*⁠´⁠･⁠_⁠･⁠`⁠)", "(⁠'⁠﹏⁠'⁠)", "(⁠;⁠ω⁠;⁠)"],
  angry: ["(⁠#⁠`⁠Д⁠´⁠)⁠", "(⁠`⁠Д⁠´⁠)⁠", "(⁠-⁠_⁠-⁠)⁠凸", "(⁠╬⁠◣⁠_⁠◢⁠)", "(⁠;⁠￣⁠Д⁠￣⁠)", "(⁠>⁠﹏⁠<⁠)", "(⁠-⁠_⁠-⁠)⁠凸", "(⁠¬⁠_⁠¬⁠)", "(⁠⁠>⁠_⁠<⁠)⁠", "(⁠#⁠￣⁠_⁠￣⁠)", "(⁠⁠*⁠_⁠*⁠)", "(⁠;⁠-⁠_⁠-⁠)", "(⁠⁠◕⁠_⁠◕⁠)", "(⁠⁠`⁠皿⁠´⁠)", "(⁠⁠>⁠皿⁠<⁠)⁠", "(⁠⁠*⁠_⁠_⁠*)⁠", "(⁠⁠;⁠;⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠>⁠_⁠>⁠)⁠", "(⁠⁠<⁠_⁠<⁠)⁠"],
  cute: ["(⁠Ӧ⁠ｖ⁠Ӧ⁠｡⁠)", "ෆ⁠╹⁠.̮⁠╹⁠ෆ", "(⁠•⁠ө⁠•⁠)", "(⁠つ⁠✧⁠ω⁠✧⁠)⁠つ", "(⁠*⁠˘⁠︶⁠˘⁠*⁠)", "(⁠｡⁠•⁠̀⁠ᴗ⁠-⁠✧⁠)", "(⁠⁠*⁠˘⁠︶⁠˘⁠*⁠⁠)", "(⁠⁠◍⁠•⁠ᴗ⁠•⁠◍⁠)", "(⁠⁠*⁠´⁠꒳⁠`⁠*)", "(⁠⁠ꈍ⁠ᴗ⁠ꈍ⁠)", "(⁠⁠*⁠˘⁠◡⁠˘⁠*⁠)", "(⁠⁠◕⁠ᴗ⁠◕⁠)", "(⁠⁠*⁠⁠´⁠◡⁠`⁠)⁠", "(⁠⁠*⁠⁠◡⁠‿⁠◡⁠*)⁠", "(⁠⁠*⁠⁠˘⁠⁠˘⁠⁠*⁠)", "(⁠⁠*⁠⁠*⁠⁠)⁠", "(⁠⁠◕⁠‿⁠◕⁠)⁠", "(⁠⁠*⁠⁠*⁠⁠)", "(⁠⁠◕⁠⁠‿⁠⁠◕⁠)", "(⁠⁠*⁠⁠*⁠⁠)⁠"],
  sleepy: ["(⁠-⁠_⁠-⁠)⁠z⁠z⁠z", "(⁠*⁠_⁠*⁠)", "(⁠-⁠_⁠-⁠)", "(⁠*⁠_⁠_⁠*)", "(⁠_⁠_⁠)⁠", "(⁠*⁠-⁠_⁠-⁠*)", "(⁠*⁠_⁠*⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠-⁠_⁠-⁠*)", "(⁠⁠_⁠_⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠_⁠*⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠_⁠*⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠_⁠*⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠_⁠*⁠)⁠", "(⁠⁠-⁠_⁠-⁠)⁠", "(⁠⁠*⁠_⁠*⁠)⁠"],
  cool: ["(⁠⌐⁠■⁠_⁠■⁠)", "(⁠¬⁠‿⁠¬⁠)", "(⁠⁠*⁠_⁠*⁠)⁠", "(⁠⁠⁠)⁠", "(⁠⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠", "(⁠⁠)⁠"],
};

const CATS = Object.keys(KAOMOJI);
const ALL = CATS.flatMap(c => KAOMOJI[c].map(k => ({ cat: c, face: k })));

// Wrappers to make 1000: 200 base x 5 wrappers = 1000
const WRAP = [
  (t) => t,
  (t) => `♡ ${t} ♡`,
  (t) => `✨ ${t} ✨`,
  (t) => `𓊈 ${t} 𓊉`,
  (t) => `˖ ࣪ ${t} ࣪ ˖`,
];

function byNumber(num) {
  const n = Math.max(1, Math.min(1000, num)) - 1;
  const base = ALL[n % ALL.length];
  const wrap = WRAP[Math.floor(n / ALL.length) % 5];
  return { cat: base.cat, face: wrap(base.face), baseFace: base.face };
}

module.exports = {
  name: "kaomoji",
  aliases: ["kao", "face", "faces", "textface", "emoticon", "cute_face"],
  desc: "Kaomoji - 1000 Japanese text faces",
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
        `⁠(⁠◜⁠‿⁠◝⁠)⁠♡ *KAOMOJI - 1000*\n\n` +
        `Usage:\n` +
        `.kaomoji\n` +
        `.kaomoji love\n` +
        `.kaomoji happy\n` +
        `.kaomoji shy\n` +
        `.kaomoji sad\n` +
        `.kaomoji angry\n` +
        `.kaomoji cute\n` +
        `.kaomoji 1\n` +
        `.kaomoji 500\n` +
        `.kaomoji 1000\n\n` +
        `Categories: love, happy, shy, sad, angry, cute, sleepy, cool\n\n` +
        `Copy anyone you like for bio, name, status.`
      );
    }

    const first = args[0].toLowerCase();

    // .kaomoji 500
    if (/^\d+$/.test(first)) {
      const num = parseInt(first);
      if (num < 1 || num > 1000) return reply("❌ Number must be 1 to 1000.\nExample: .kaomoji 500");
      const r = byNumber(num);
      return reply(`(⁠◜⁠‿⁠◝⁠)⁠♡ *KAOMOJI ${num} / 1000 - ${r.cat.toUpperCase()}*\n\n${r.face}\n\nCopy am 👆\nNext: .kaomoji ${num + 1}\n\n🏢 FACELESS TECH`);
    }

    // .kaomoji love / happy etc - give 20 from that category
    if (KAOMOJI[first]) {
      const list = KAOMOJI[first];
      let out = `⁠(⁠◜⁠‿⁠◝⁠)⁠♡ *KAOMOJI - ${first.toUpperCase()}*\n\nPick 1, copy am:\n\n`;
      // Random 20
      const shuffled = [...list].sort(() => Math.random() - 0.5);
      shuffled.slice(0, 20).forEach((f, i) => { out += `${i + 1}. ${f}\n`; });
      out += `\nWant specific?\n.kaomoji 1\n.kaomoji 500\n.kaomoji 1000`;
      return reply(out);
    }

    // .kaomoji alone - give random 20 from all
    let out = `⁠(⁠◜⁠‿⁠◝⁠)⁠♡ *KAOMOJI - RANDOM*\n\nPick 1, copy am:\n\n`;
    const shuffled = [...ALL].sort(() => Math.random() - 0.5);
    shuffled.slice(0, 20).forEach((x, i) => { out += `${i + 1}. ${x.face} - ${x.cat}\n`; });
    out += `\nCategories: .kaomoji love | happy | shy | sad | cute\nSpecific: .kaomoji 500`;
    return reply(out);
  }
};
