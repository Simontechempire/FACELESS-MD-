"use strict";
// Commands/stt.js - Voice Note To Text V2
// FIX: Real download, Reply + Direct caption both work, Nigerian English, Short
// Real Groq Whisper. Needs GROQ_API_KEY in Render env.

const axios = require("axios");
const FormData = require("form-data");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

async function downloadAudioBuffer(sock, msg) {
  // msg = full message object that contains audioMessage
  const audioMsg = msg?.message?.audioMessage || msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage?.audioMessage;
  if (!audioMsg) return null;
  const stream = await downloadContentFromMessage(audioMsg, "audio");
  let buf = Buffer.from([]);
  for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
  return buf;
}

module.exports = {
  name: "stt",
  aliases: ["speechtotext", "transcribe", "totext"],
  desc: "Voice note to text - Real Groq Whisper",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    if (!process.env.GROQ_API_KEY) {
      return reply("No Groq key found.\nAdd GROQ_API_KEY in Render Environment, then restart the bot.");
    }

    // ===== FIX: Find audio in 3 places =====
    // 1. Direct VN with caption .stt
    // 2. Reply to VN
    // 3. Quoted VN inside extendedText
    let targetMsg = null;
    let audioFound = false;

    // Case 1: This message itself is a VN with caption .stt
    if (m?.message?.audioMessage) {
      targetMsg = m;
      audioFound = true;
    }

    // Case 2 + 3: Reply / Quoted
    if (!audioFound) {
      const ctxInfo = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || m?.message?.videoMessage?.contextInfo || {};
      const quoted = ctxInfo.quotedMessage;
      if (quoted?.audioMessage) {
        // Build a fake full message for downloader
        targetMsg = { message: { audioMessage: quoted.audioMessage } };
        audioFound = true;
      }
      // Also check audioMessage inside quoted extended
      if (!audioFound && quoted?.extendedTextMessage?.contextInfo?.quotedMessage?.audioMessage) {
        targetMsg = { message: { audioMessage: quoted.extendedTextMessage.contextInfo.quotedMessage.audioMessage } };
        audioFound = true;
      }
    }

    if (!audioFound || !targetMsg) {
      return reply("Reply to a voice note with .stt\nOr send a voice note with caption .stt");
    }

    try {
      await reply("Transcribing voice note, please wait...");

      // ===== FIX: Real Baileys download =====
      let buf = null;
      try {
        buf = await downloadAudioBuffer(sock, targetMsg);
      } catch (e) { console.log("[STT DOWNLOAD FAIL]", e.message); }

      // Fallback: old downloadMediaMessage method
      if (!buf || buf.length < 100) {
        try {
          if (sock.downloadMediaMessage) {
            const dl = await sock.downloadMediaMessage(targetMsg);
            if (dl && dl.length > 100) buf = Buffer.from(dl);
          }
        } catch (e) { console.log("[STT FALLBACK DOWNLOAD FAIL]", e.message); }
      }

      if (!buf || buf.length < 100) throw new Error("Could not download voice note. Try again.");

      // Language: .stt yo / .stt ig / .stt ha / .stt en - default en
      const langArg = (args[0] || "en").toLowerCase().replace(/[^a-z]/g, "");
      const langMap = { en: "en", eng: "en", yo: "yo", yoruba: "yo", ig: "ig", igbo: "ig", ha: "ha", hausa: "ha", pcm: "en" };
      const language = langMap[langArg] || "en";

      const form = new FormData();
      form.append("file", buf, { filename: "voice.ogg", contentType: "audio/ogg" });
      form.append("model", "whisper-large-v3");
      form.append("language", language);
      form.append("response_format", "json");

      const r = await axios.post("https://api.groq.com/openai/v1/audio/transcriptions", form, {
        headers: { ...form.getHeaders(), Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        timeout: 60000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      });

      let text = r.data?.text?.trim() || "";
      if (!text) throw new Error("Empty transcription. Voice note may be too quiet.");

      // Clean repeat + Short (max 10 lines)
      text = text.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
      const lines = text.split("\n").filter(l => l.trim() !== "").slice(0, 10);
      text = lines.join("\n");

      return reply(`Voice To Text\n\n${text}`);
    } catch (e) {
      console.log("[STT ERROR]", e.response?.data || e.message);
      const msg = e.response?.data?.error?.message || e.message;
      // Short Nigerian English error, no pidgin
      if (msg.includes("401") || msg.toLowerCase().includes("invalid")) return reply("Groq key is invalid. Check GROQ_API_KEY in Render.");
      if (msg.toLowerCase().includes("rate") || msg.includes("429")) return reply("Groq limit reached. Please try again in a minute.");
      return reply(`Transcription failed.\n${msg.slice(0, 120)}`);
    }
  }
};
