"use strict";
// Commands/translate.js - .translate <lang> <text> OR reply to message
// .translate es Hello how are you
// .translate fr + reply to message
// .translate ig Hello = Igbo
// Real Google Translate API, no fake

const axios = require("axios");

const LANGS = {
  en: "English", es: "Spanish", fr: "French", de: "German", it: "Italian",
  pt: "Portuguese", ar: "Arabic", zh: "Chinese", ja: "Japanese", ko: "Korean",
  hi: "Hindi", ru: "Russian", tr: "Turkish", nl: "Dutch", sw: "Swahili",
  ha: "Hausa", ig: "Igbo", yo: "Yoruba", pcm: "Pidgin", am: "Amharic",
  zu: "Zulu", xh: "Xhosa", so: "Somali", id: "Indonesian", th: "Thai",
  vi: "Vietnamese", ms: "Malay", tl: "Filipino", uk: "Ukrainian", pl: "Polish"
};

async function realTranslate(text, to) {
  const r = await axios.get("https://translate.googleapis.com/translate_a/single", {
    params: { client: "gtx", sl: "auto", tl: to, dt: "t", q: text },
    timeout: 20000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  const translated = (r.data?.[0] || []).map(x => x[0]).join("");
  const detected = r.data?.[2] || "auto";
  if (!translated) throw new Error("Empty translation");
  return { translated, detected };
}

module.exports = {
  name: "translate",
  aliases: ["tr", "trans"],
  desc: "Translate text to any language",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // Reply to a message = translate that message
    const quotedText = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
      || m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text
      || m?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage?.caption
      || "";

    let to = (args[0] || "").toLowerCase();
    let text = "";

    if (quotedText) {
      // .translate fr + reply
      if (!to || !LANGS[to]) return reply(`Reply with a language code.\n\nUsage: .translate fr (reply to message)\n\nLangs: ${Object.keys(LANGS).join(", ")}`);
      text = quotedText;
    } else {
      // .translate fr Hello world
      if (!to || !LANGS[to]) {
        return reply(
          `🌍 *TRANSLATE*\n\n` +
          `Usage: .translate <lang> <text>\n` +
          `Example: .translate es Hello how are you\n` +
          `Example: .translate fr Hello\n` +
          `Example: .translate ig Hello\n\n` +
          `Or reply to a message:\n.translate yo (reply)\n\n` +
          `Langs: ${Object.keys(LANGS).join(", ")}`
        );
      }
      text = args.slice(1).join(" ").trim();
      if (!text) return reply(`No text.\nUsage: .translate ${to} Hello world`);
    }

    try {
      const { translated, detected } = await realTranslate(text, to);
      return reply(
        `🌍 *TRANSLATE*\n\n` +
        `From: ${(LANGS[detected] || detected).toUpperCase()} (${detected})\n` +
        `To: ${LANGS[to].toUpperCase()} (${to})\n\n` +
        `📝 *Original:*\n${text}\n\n` +
        `✅ *Translated:*\n${translated}`
      );
    } catch (e) {
      return reply(`❌ Translate failed.\n${e.message}\n\nTry: .translate es Hello`);
    }
  }
};
