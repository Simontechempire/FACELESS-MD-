"use strict";
// Commands/translate.js - SMART TRANSLATE V3 - FIXED 404
// .translate = Auto: English stays English, Other language -> English
// .translate <lang> = Translate to that lang
// Works on: Reply to TEXT, Reply to VOICE NOTE, Direct text
// FIX: Old Google gtx endpoint don give 404. Now use MyMemory + Google + Libre = 3 fallbacks.

const axios = require("axios");
const FormData = require("form-data");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const LANGS = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian",
  pt: "Portuguese", ar: "Arabic", zh: "Chinese", ja: "Japanese", ko: "Korean",
  hi: "Hindi", ru: "Russian", tr: "Turkish", nl: "Dutch", sw: "Swahili",
  ha: "Hausa", ig: "Igbo", yo: "Yoruba", pcm: "Pidgin", am: "Amharic",
  zu: "Zulu", xh: "Xhosa", so: "Somali", id: "Indonesian", th: "Thai",
  vi: "Vietnamese", ms: "Malay", tl: "Filipino", uk: "Ukrainian", pl: "Polish"
};

// ===== FIX 404: 3 APIs, try one by one =====
async function translateViaMyMemory(text, to, fromLang = "auto") {
  // MyMemory - Free, no key, no 404, works on Render
  const from = fromLang === "auto" ? "auto" : fromLang;
  const r = await axios.get("https://api.mymemory.translated.net/get", {
    params: { q: text, langpair: `${from}|${to}` },
    timeout: 20000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const translated = r.data?.responseData?.translatedText || "";
  if (!translated) throw new Error("MyMemory empty");
  // MyMemory no dey give detected lang well, we go detect small
  return { translated, detected: fromLang };
}

async function translateViaGoogle(text, to, fromLang = "auto") {
  // Google - try new endpoint, not old gtx wey don 404
  const urls = [
    "https://translate.googleapis.com/translate_a/single",
    "https://translate.google.com/translate_a/single",
  ];
  for (const url of urls) {
    try {
      const r = await axios.get(url, {
        params: { client: "gtx", sl: fromLang, tl: to, dt: "t", q: text },
        timeout: 20000,
        headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" }
      });
      const translated = (r.data?.[0] || []).map(x => x[0]).join("");
      const detected = r.data?.[2] || fromLang;
      if (translated) return { translated, detected };
    } catch (e) {
      if (e.response?.status === 404) continue; // Try next URL, no stop
      throw e;
    }
  }
  throw new Error("Google 404");
}

async function translateViaLibre(text, to, fromLang = "auto") {
  // LibreTranslate public - free fallback
  const r = await axios.post("https://libretranslate.de/translate", {
    q: text, source: fromLang === "auto" ? "auto" : fromLang, target: to, format: "text"
  }, { timeout: 20000, headers: { "Content-Type": "application/json" } });
  const translated = r.data?.translatedText || "";
  if (!translated) throw new Error("Libre empty");
  return { translated, detected: fromLang };
}

async function realTranslate(text, to, fromLang = "auto") {
  // Try MyMemory first (most stable) -> Google -> Libre
  const methods = [translateViaMyMemory, translateViaGoogle, translateViaLibre];
  let lastErr = null;
  for (const fn of methods) {
    try {
      const res = await fn(text, to, fromLang);
      if (res.translated && res.translated.trim()) return res;
    } catch (e) {
      console.log(`[TRANSLATE ${fn.name} FAIL]`, e.response?.status || e.message);
      lastErr = e;
      continue;
    }
  }
  throw lastErr || new Error("All translate APIs failed");
}

// Simple detect: If text na English, MyMemory go return same text. We use Google detect if available, else assume auto.
async function detectLang(text) {
  try {
    const r = await axios.get("https://translate.googleapis.com/translate_a/single", {
      params: { client: "gtx", sl: "auto", tl: "en", dt: "t", q: text.slice(0, 200) },
      timeout: 10000, headers: { "User-Agent": "Mozilla/5.0" }
    });
    const detected = r.data?.[2] || "auto";
    return String(detected).toLowerCase().slice(0, 2);
  } catch {
    // Fallback: If text get only English letters + common English words, assume en
    const lower = text.toLowerCase();
    const englishWords = [" the ", " and ", " is ", " are ", " you ", " hello ", " how ", " what ", " this ", " that "];
    if (englishWords.some(w => lower.includes(w))) return "en";
    return "auto";
  }
}

async function transcribeVN(sock, audioMessage) {
  if (!process.env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY in Render. Add it and restart.");
  const stream = await downloadContentFromMessage(audioMessage, "audio");
  let buf = Buffer.from([]);
  for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
  if (!buf || buf.length < 100) throw new Error("Could not download voice note.");

  const form = new FormData();
  form.append("file", buf, { filename: "voice.ogg", contentType: "audio/ogg" });
  form.append("model", "whisper-large-v3");
  form.append("response_format", "verbose_json");

  const r = await axios.post("https://api.groq.com/openai/v1/audio/transcriptions", form, {
    headers: { ...form.getHeaders(), Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    timeout: 60000, maxBodyLength: Infinity, maxContentLength: Infinity,
  });
  const text = (r.data?.text || "").trim();
  const detectedLang = (r.data?.language || "auto").toLowerCase().slice(0, 2);
  if (!text) throw new Error("Empty transcription.");
  return { text, detectedLang };
}

function cleanText(t) {
  let x = String(t || "").trim();
  x = x.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
  const lines = x.split("\n").filter(l => l.trim() !== "").slice(0, 10);
  return lines.join("\n");
}

module.exports = {
  name: "translate",
  aliases: ["tr", "trans"],
  desc: "Smart Translate - English stays English, Other -> English, VN + Text",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const ctxInfo = m?.message?.extendedTextMessage?.contextInfo || {};
    const quoted = ctxInfo.quotedMessage || null;
    const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || quoted?.imageMessage?.caption || quoted?.videoMessage?.caption || "";
    const quotedAudio = quoted?.audioMessage || null;
    const directAudio = m?.message?.audioMessage || null;

    let first = (args[0] || "").toLowerCase().replace(/[^a-z]/g, "");
    let to = null;
    let directText = "";
    if (first && LANGS[first]) { to = first; directText = args.slice(1).join(" ").trim(); }
    else { to = "en"; directText = args.join(" ").trim(); }

    try {
      // ===== CASE 1: Reply to VOICE NOTE =====
      if (quotedAudio || directAudio) {
        await reply("Transcribing voice note, please wait...");
        const audioMsg = quotedAudio || directAudio;
        const { text: original, detectedLang } = await transcribeVN(sock, audioMsg);
        const detected = LANGS[detectedLang] ? detectedLang : "auto";

        if (to === detected || (to === "en" && detectedLang === "en")) {
          return reply(`Voice Note - English\n\n${cleanText(original)}`);
        }
        const { translated } = await realTranslate(original, to, detected === "auto" ? "auto" : detected);
        return reply(`Voice Note - ${LANGS[detected] || detected} to ${LANGS[to]}\n\nOriginal:\n${cleanText(original)}\n\nTranslated:\n${cleanText(translated)}`);
      }

      // ===== CASE 2: Reply to TEXT or Direct TEXT =====
      let text = quotedText || directText;
      if (!text) {
        return reply("Usage:\n.translate (reply to message)\n.translate fr (reply to message)\n.translate es Hello how are you\n\nNo lang = Other language to English.\nEnglish stays English.");
      }

      const detected = await detectLang(text);
      const userGaveLang = first && LANGS[first];

      if (!userGaveLang && detected === "en") {
        return reply(`English - No translation needed\n\n${cleanText(text)}`);
      }
      if (userGaveLang && detected === to) {
        return reply(`Already ${LANGS[to]}\n\n${cleanText(text)}`);
      }

      const { translated } = await realTranslate(text, to, "auto");
      return reply(`${LANGS[detected] || detected} to ${LANGS[to]}\n\nOriginal:\n${cleanText(text)}\n\nTranslated:\n${cleanText(translated)}`);

    } catch (e) {
      console.log("[TRANSLATE ERROR]", e.response?.status, e.response?.data || e.message);
      // If na 404, e go don try all 3 APIs, so tell user real reason
      if (e.response?.status === 404) {
        return reply(`Translate failed - 404 from Google.\nI don try MyMemory + Google + Libre.\nCheck your internet / try again in 1 min.\n\nError: ${e.message.slice(0, 100)}`);
      }
      return reply(`Translate failed.\n${(e.message || "Try again").slice(0, 120)}`);
    }
  }
};
