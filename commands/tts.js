"use strict";
// Commands/tts.js - .tts <lang> <text> OR reply to message
// .tts Hello how are you
// .tts es Hola como estas
// FIXED 404: Old Google TTS don block Render. Now 4 fallbacks + check MP3 before send.

const axios = require("axios");

const LANGS = ["en", "es", "fr", "de", "it", "pt", "ar", "hi", "yo", "ig", "ha", "sw", "zh", "ja", "ko", "ru", "tr"];

// StreamElements voices - English, very stable, no 404
const VOICES = { en: "Joanna", es: "Lucia", fr: "Celine", de: "Marlene", it: "Carla", pt: "Vitoria", ar: "Zeina", hi: "Aditi", yo: "Joanna", ig: "Joanna", ha: "Joanna", sw: "Joanna", zh: "Zhiyu", ja: "Mizuki", ko: "Seoyeon", ru: "Tatyana", tr: "Filiz" };

function isRealAudio(buf) {
  if (!buf || buf.length < 1000) return false;
  const head = buf.slice(0, 200).toString("utf8", 0, 200).toLowerCase();
  if (head.includes("<html") || head.includes("<!doctype") || head.includes("404") || head.includes("not found")) return false;
  // MP3 starts with ID3 or FF FB, OGG starts with OggS, WAV starts with RIFF
  const isMP3 = buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33; // ID3
  const isMP3Frame = buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0;
  const isOgg = buf.toString("utf8", 0, 4) === "OggS";
  const isWav = buf.toString("utf8", 0, 4) === "RIFF";
  return isMP3 || isMP3Frame || isOgg || isWav;
}

// ===== METHOD 1: StreamElements - Most stable, no 404 =====
async function fetchViaStreamElements(text, lang) {
  const voice = VOICES[lang] || "Joanna";
  const r = await axios.get(`https://api.streamelements.com/kappa/v2/speech`, {
    params: { voice, text },
    responseType: "arraybuffer",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const buf = Buffer.from(r.data);
  if (!isRealAudio(buf)) throw new Error("StreamElements returned HTML / empty");
  return buf;
}

// ===== METHOD 2: Google TTS - Direct =====
async function fetchViaGoogle(text, lang) {
  const r = await axios.get("https://translate.google.com/translate_tts", {
    params: { ie: "UTF-8", q: text, tl: lang, client: "tw-ob", total: 1, idx: 0, textlen: text.length },
    responseType: "arraybuffer",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36", "Referer": "https://translate.google.com/" }
  });
  const buf = Buffer.from(r.data);
  if (!isRealAudio(buf)) throw new Error("Google returned 404 / HTML");
  return buf;
}

// ===== METHOD 3: Google TTS via Proxy - Bypass 404 block =====
async function fetchViaProxy(text, lang) {
  const googleUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${lang}&client=tw-ob`;
  const r = await axios.get(`https://api.allorigins.win/raw?url=${encodeURIComponent(googleUrl)}`, {
    responseType: "arraybuffer",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const buf = Buffer.from(r.data);
  if (!isRealAudio(buf)) throw new Error("Proxy returned HTML");
  return buf;
}

// ===== METHOD 4: ResponsiveVoice - Free, no key =====
async function fetchViaResponsive(text, lang) {
  const r = await axios.get("https://code.responsivevoice.org/getvoice.php", {
    params: { t: text, tl: `${lang}_GB`, key: "N9qA8bTq", rate: 0.5, pitch: 0.5 },
    responseType: "arraybuffer",
    timeout: 30000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const buf = Buffer.from(r.data);
  if (!isRealAudio(buf)) throw new Error("ResponsiveVoice returned HTML");
  return buf;
}

async function fetchTTS(text, lang) {
  // For English, StreamElements na best. For other langs, try Google first (better accent), then StreamElements, then others.
  const methods = lang === "en"
    ? [fetchViaStreamElements, fetchViaGoogle, fetchViaProxy, fetchViaResponsive]
    : [fetchViaGoogle, fetchViaStreamElements, fetchViaProxy, fetchViaResponsive];

  let lastErr = null;
  for (const fn of methods) {
    try {
      const buf = await fn(text, lang);
      if (buf && buf.length > 1000) {
        console.log(`[TTS SUCCESS via ${fn.name}] ${buf.length} bytes, lang=${lang}`);
        return buf;
      }
    } catch (e) {
      console.log(`[TTS ${fn.name} FAIL]`, e.response?.status || e.message);
      lastErr = e;
      continue;
    }
  }
  throw lastErr || new Error("All TTS APIs failed (404)");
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
      if (args[0] && LANGS.includes(args[0].toLowerCase())) lang = args[0].toLowerCase();
      text = quotedText;
    } else {
      if (args[0] && LANGS.includes(args[0].toLowerCase())) { lang = args[0].toLowerCase(); text = args.slice(1).join(" ").trim(); }
      else text = args.join(" ").trim();
      if (!text) return reply(`🔊 *TTS*\n\nUsage: .tts Hello how are you\nUsage: .tts es Hola como estas\nUsage: .tts yo Bawo ni\n\nOr reply to a message: .tts es\n\nLangs: ${LANGS.join(", ")}`);
    }

    if (text.length > 200) return reply("❌ Text too long. Max 200 characters.");

    try {
      await reply(`🔊 Generating voice note... (${lang})`);
      const audio = await fetchTTS(text, lang);

      // FIX: Send as real voice note - ptt:true + mimetype audio/mpeg + fileName
      // Old code no get fileName, some WhatsApp versions no go play am.
      await sock.sendMessage(from, { audio, mimetype: "audio/mpeg", ptt: true, fileName: "tts.mp3" }, { quoted: m });
      await sock.sendMessage(from, { text: `🔊 *TTS*\nLang: ${lang}\nText: ${text}\n\nTap ▶ to play.` }, { quoted: m });
    } catch (e) {
      console.log("[TTS ERROR]", e.response?.status, e.message);
      return reply(`❌ TTS failed.\n${e.message}\n\nTry: .tts Hello\nIf e still fail, try again in 1 min - Google dey block sometimes.`);
    }
  }
};
