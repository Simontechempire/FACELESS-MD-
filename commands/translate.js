"use strict";
// Commands/translate.js - SMART TRANSLATE V2
// .translate = Auto: English stays English, Other language -> English
// .translate <lang> = Translate to that lang
// Works on: Reply to TEXT, Reply to VOICE NOTE, Direct text
// FIX: VN no longer translates to wrong country language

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

async function realTranslate(text, to, fromLang = "auto") {
  const r = await axios.get("https://translate.googleapis.com/translate_a/single", {
    params: { client: "gtx", sl: fromLang, tl: to, dt: "t", q: text },
    timeout: 20000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const translated = (r.data?.[0] || []).map(x => x[0]).join("");
  const detected = r.data?.[2] || fromLang;
  if (!translated) throw new Error("Empty translation");
  return { translated, detected };
}

// ===== FIX: Transcribe VN in ORIGINAL language, no force to English =====
async function transcribeVN(sock, audioMessage) {
  if (!process.env.GROQ_API_KEY) throw new Error("No GROQ_API_KEY in Render. Add it and restart.");
  const stream = await downloadContentFromMessage(audioMessage, "audio");
  let buf = Buffer.from([]);
  for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
  if (!buf || buf.length < 100) throw new Error("Could not download voice note.");

  const form = new FormData();
  form.append("file", buf, { filename: "voice.ogg", contentType: "audio/ogg" });
  form.append("model", "whisper-large-v3");
  // NO language param = Whisper auto-detects original language. This is the fix.
  // Old code forced language=en, so Spanish VN came out as broken English.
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

    // ===== Get quoted content: TEXT or VN =====
    const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || quoted?.imageMessage?.caption || quoted?.videoMessage?.caption || "";
    const quotedAudio = quoted?.audioMessage || null;
    // Direct VN with caption .translate
    const directAudio = m?.message?.audioMessage || null;

    // ===== Parse lang: .translate fr ... or .translate (no lang) =====
    let first = (args[0] || "").toLowerCase().replace(/[^a-z]/g, "");
    let to = null;
    let directText = "";
    if (first && LANGS[first]) {
      to = first;
      directText = args.slice(1).join(" ").trim();
    } else {
      // No lang given = SMART AUTO: Other language -> English
      to = "en";
      directText = args.join(" ").trim();
    }

    try {
      // ===== CASE 1: Reply to VOICE NOTE =====
      if (quotedAudio || directAudio) {
        await reply("Transcribing voice note, please wait...");
        const audioMsg = quotedAudio || directAudio;
        const { text: original, detectedLang } = await transcribeVN(sock, audioMsg);

        // If user gave a target lang AND it is different from detected, translate
        // If no lang given (auto en) AND detected is already English, send EXACTLY as said
        const detected = LANGS[detectedLang] ? detectedLang : "auto";

        if (to === detected || (to === "en" && (detected === "en" || detectedLang === "en"))) {
          // English VN -> Exact words, no translation
          return reply(`Voice Note - English\n\n${cleanText(original)}`);
        }

        // Other language VN -> Translate to target (default English)
        const { translated } = await realTranslate(original, to, detected === "auto" ? "auto" : detected);
        return reply(`Voice Note - ${LANGS[detected] || detected} to ${LANGS[to]}\n\nOriginal:\n${cleanText(original)}\n\nTranslated:\n${cleanText(translated)}`);
      }

      // ===== CASE 2: Reply to TEXT or Direct TEXT =====
      let text = quotedText || directText;
      if (!text) {
        return reply("Usage:\n.translate (reply to message)\n.translate fr (reply to message)\n.translate es Hello how are you\n\nNo lang = Other language to English.\nEnglish stays English.");
      }

      // First detect language via Google
      const detect = await realTranslate(text, "en", "auto");
      const detected = (detect.detected || "auto").toLowerCase().slice(0, 2);

      // If user did NOT give a lang (auto mode) and text is already English, send exact
      const userGaveLang = first && LANGS[first];
      if (!userGaveLang && detected === "en") {
        return reply(`English - No translation needed\n\n${cleanText(text)}`);
      }

      // If target is same as detected, send exact
      if (userGaveLang && detected === to) {
        return reply(`Already ${LANGS[to]}\n\n${cleanText(text)}`);
      }

      // Otherwise translate
      const { translated } = await realTranslate(text, to, "auto");
      return reply(`${LANGS[detected] || detected} to ${LANGS[to]}\n\nOriginal:\n${cleanText(text)}\n\nTranslated:\n${cleanText(translated)}`);

    } catch (e) {
      console.log("[TRANSLATE ERROR]", e.response?.data || e.message);
      return reply(`Translate failed.\n${(e.message || "Try again").slice(0, 120)}`);
    }
  }
};
