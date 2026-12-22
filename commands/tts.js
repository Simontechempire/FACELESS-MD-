"use strict";
// Commands/tts.js - .tts <lang> <text> OR reply to message
// .tts Hello how are you
// .tts es Hola como estas
// Real Google TTS, sends as voice note

const axios = require("axios");

const LANGS = ["en", "es", "fr", "de", "it", "pt", "ar", "hi", "yo", "ig", "ha", "sw", "zh", "ja", "ko", "ru", "tr"];

async function fetchTTS(text, lang) {
  const r = await axios.get("https://translate.google.com/translate_tts", {
    params: { ie: "UTF-8", q: text, tl: lang, client: "tw-ob", "total": 1, "idx": 0, "textlen": text.length },
    responseType: "arraybuffer",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0", "Referer": "https://translate.google.com/" }
  });
  if (!r.data || r.data.length < 1000) throw new Error("TTS empty");
  return Buffer.from(r.data);
}

module.exports = {
  name: "tts",
  aliases: ["texttospeech", "speak", "voice"],
  desc: "Text to voice note",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const quotedText = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
      || m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text || "";

    let lang = "en";
    let text = "";

    if (quotedText) {
      // .tts es + reply
      if (args[0] && LANGS.includes(args[0].toLowerCase())) lang = args[0].toLowerCase();
      text = quotedText;
    } else {
      if (args[0] && LANGS.includes(args[0].toLowerCase())) { lang = args[0].toLowerCase(); text = args.slice(1).join(" ").trim(); }
      else text = args.join(" ").trim();
      if (!text) return reply(`🔊 *TTS*\n\nUsage: .tts Hello how are you\nUsage: .tts es Hola como estas\nUsage: .tts yo Bawo ni\n\nOr reply to a message: .tts es\n\nLangs: ${LANGS.join(", ")}`);
    }

    if (text.length > 200) return reply("❌ Text too long. Max 200 characters.");

    try {
      const audio = await fetchTTS(text, lang);
      await sock.sendMessage(from, { audio, mimetype: "audio/mpeg", ptt: true }, { quoted: m });
      await sock.sendMessage(from, { text: `🔊 *TTS*\nLang: ${lang}\nText: ${text}` }, { quoted: m });
    } catch (e) {
      return reply(`❌ TTS failed.\n${e.message}\n\nTry: .tts Hello`);
    }
  }
};
