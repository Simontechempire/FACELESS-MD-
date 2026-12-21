"use strict";
// Commands/download/ringtone.js - .ringtone iphone / .ringtone samsung
// Download ringing tone + send as audio
// FACELESS TECH - 2348071569915 | 2348122029123

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

module.exports = {
  name: "ringtone",
  aliases: ["ring", "ringtonedownload", "downloadringtone", "tone"],
  desc: "Download ringing tone",
  category: "Download",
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

    const query = args.join(" ").trim();
    if (!query) {
      return reply(
        `🔔 *RINGTONE DOWNLOAD*\n\n` +
        `Usage:\n` +
        `.ringtone iphone\n` +
        `.ringtone samsung\n` +
        `.ringtone nokia tune\n` +
        `.ringtone iphone 14\n` +
        `.ringtone alarm loud\n\n` +
        `Bot go download am + send as audio.`
      );
    }

    try {
      await reply(`⏳ Downloading *${query}* ringtone...`);

      // 1. Search ringtone - using free API
      let audioUrl = null;
      let title = query;

      try {
        const res = await axios.get(`https://api.davidcyriltech.com/download/ringtone?query=${encodeURIComponent(query)}`, { timeout: 20000 });
        const data = res.data;
        if (data?.result?.url || data?.url || data?.download) {
          audioUrl = data.result?.url || data.url || data.download;
          title = data.result?.title || data.title || query;
        }
      } catch {}

      // 2. Fallback - search via MyInstants / YouTube style API
      if (!audioUrl) {
        try {
          const res2 = await axios.get(`https://kaiz-apis.vercel.app/api/ringtone?query=${encodeURIComponent(query)}`, { timeout: 20000 });
          if (res2.data?.result?.url) {
            audioUrl = res2.data.result.url;
            title = res2.data.result.title || query;
          }
        } catch {}
      }

      if (!audioUrl) {
        return reply(
          `❌ No fit find *${query}* ringtone.\n\n` +
          `Try another name:\n` +
          `.ringtone iphone\n` +
          `.ringtone samsung\n` +
          `.ringtone nokia\n` +
          `.ringtone piano`
        );
      }

      // 3. Download + send as audio
      const tmpFile = path.join(os.tmpdir(), `ringtone_${Date.now()}.mp3`);
      const dl = await axios.get(audioUrl, { responseType: "arraybuffer", timeout: 60000 });
      fs.writeFileSync(tmpFile, Buffer.from(dl.data));

      await sock.sendMessage(from, {
        audio: fs.readFileSync(tmpFile),
        mimetype: "audio/mpeg",
        fileName: `${title}.mp3`,
        ptt: false
      }, { quoted: m });

      // Also send as document so user fit set am as ringtone
      await sock.sendMessage(from, {
        document: fs.readFileSync(tmpFile),
        mimetype: "audio/mpeg",
        fileName: `${title}.mp3`
      }, { quoted: m });

      try { fs.unlinkSync(tmpFile); } catch {}

      return reply(
        `✅ *RINGTONE SENT*\n\n` +
        `🔔 Name: ${title}\n` +
        `📥 First one na audio, second one na file\n` +
        `Set am as ringtone for your phone.\n\n` +
        `🏢 FACELESS TECH`
      );

    } catch (e) {
      console.error("[RINGTONE ERROR]", e);
      return reply("❌ Failed to download ringtone. Try again or try another name.");
    }
  }
};
