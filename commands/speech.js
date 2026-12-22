"use strict";
// Commands/stt.js - Reply to voice note + .stt
// Real Groq Whisper. Needs GROQ_API_KEY in Render env.

const axios = require("axios");
const FormData = require("form-data");

module.exports = {
  name: "stt",
  aliases: ["speechtotext", "transcribe", "totext"],
  desc: "Voice note to text - real Groq Whisper",
  category: "Tools",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    if (!process.env.GROQ_API_KEY) {
      return reply(`❌ No Groq key.\n\nAdd in Render > Environment:\nGROQ_API_KEY=gsk_xxxx\n\nThen restart bot.`);
    }

    const quoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quoted?.audioMessage) {
      return reply(`🎤 *STT*\n\nReply to a voice note:\n.stt`);
    }

    try {
      await reply("🎤 Transcribing voice note...");
      const buf = await sock.downloadMediaMessage({ key: m.key, message: quoted });
      if (!buf || buf.length < 100) throw new Error("Could not download voice note");

      const form = new FormData();
      form.append("file", buf, { filename: "voice.ogg", contentType: "audio/ogg" });
      form.append("model", "whisper-large-v3");
      form.append("language", args[0] || "en");

      const r = await axios.post("https://api.groq.com/openai/v1/audio/transcriptions", form, {
        headers: { ...form.getHeaders(), Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        timeout: 60000
      });

      const text = r.data?.text?.trim();
      if (!text) throw new Error("Empty transcription");
      return reply(`🎤 *VOICE TO TEXT*\n\n📝 *Said:*\n${text}`);
    } catch (e) {
      return reply(`❌ STT failed.\n${e.response?.data?.error?.message || e.message}`);
    }
  }
};
