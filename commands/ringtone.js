"use strict";
// Commands/download/ringtone.js - .ringtone iphone - FIXED REAL DOWNLOAD
// FIX: Old APIs dead/fake. Now MyInstants real scrape + YouTube Piped fallback
// No fake API, real mp3 download + size check

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const yts = require("yt-search");

const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz"];

async function searchMyInstants(query) {
  // MyInstants: https://www.myinstants.com/en/search/?name=iphone
  const url = `https://www.myinstants.com/en/search/?name=${encodeURIComponent(query)}`;
  const r = await axios.get(url, { timeout: 20000, headers: HEADERS });
  const html = String(r.data || "");
  // Real mp3s: /media/sounds/xxx.mp3 or https://www.myinstants.com/media/sounds/...
  const matches = [...html.matchAll(/\/media\/sounds\/[^"'\s]+\.mp3/gi)].map(m => "https://www.myinstants.com" + m[0]);
  // Also titles: <div class="instant"> ... <a ...>Title</a>
  const titles = [...html.matchAll(/class="instant-link"[^>]*>([^<]+)</g)].map(m => m[1].trim());
  const unique = [...new Set(matches)];
  if (!unique.length) throw new Error("MyInstants no result");
  // Return first 3 with titles
  return unique.slice(0, 3).map((u, i) => ({ url: u, title: titles[i] || query }));
}

async function downloadBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 20*1024*1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 5000) throw new Error("File too small - " + buf.length + " bytes");
  // Check mp3 magic: ID3 or FF FB
  const isMp3 = buf.slice(0,3).toString() === "ID3" || buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0;
  if (!isMp3 && buf.length < 20000) throw new Error("Not real mp3");
  return buf;
}

async function downloadViaYouTube(query) {
  // Fallback: search YouTube "<query> ringtone" and download audio via Piped
  const res = await yts(`${query} ringtone`);
  const v = res.videos?.[0];
  if (!v) throw new Error("YouTube no result");
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${v.videoId}`, { timeout: 15000, headers: HEADERS });
      const streams = r.data?.audioStreams || [];
      if (!streams.length) continue;
      streams.sort((a,b) => (b.bitrate||0)-(a.bitrate||0));
      const dl = await axios.get(streams[0].url, { responseType: "arraybuffer", timeout: 60000, headers: HEADERS, maxContentLength: 20*1024*1024 });
      const buf = Buffer.from(dl.data);
      if (buf.length > 10000) return { buffer: buf, title: v.title };
    } catch {}
  }
  throw new Error("Piped failed");
}

module.exports = {
  name: "ringtone",
  aliases: ["ring", "ringtonedownload", "downloadringtone", "tone"],
  desc: "Download REAL ringing tone - MyInstants",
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
        `🔔 *RINGTONE DOWNLOAD - REAL*\n\n` +
        `Usage:\n` +
        `.ringtone iphone\n` +
        `.ringtone samsung\n` +
        `.ringtone nokia tune\n` +
        `.ringtone iphone 14\n` +
        `.ringtone alarm loud\n\n` +
        `Bot go download real mp3 + send as audio.`
      );
    }

    try {
      await reply(`⏳ Downloading REAL *${query}* ringtone... (MyInstants)`);

      let buffer = null;
      let title = query;
      let source = "";

      // 1. TRY MyInstants - REAL
      try {
        const results = await searchMyInstants(query);
        console.log(`[RINGTONE] MyInstants found ${results.length}:`, results[0]?.url);
        for (const item of results) {
          try {
            buffer = await downloadBuffer(item.url);
            title = item.title || query;
            source = "MyInstants";
            break;
          } catch (e) { console.log("[RINGTONE] MyInstants item fail:", e.message); }
        }
        if (!buffer) throw new Error("All MyInstants files failed");
      } catch (e) {
        console.log("[RINGTONE] MyInstants failed, trying YouTube:", e.message);
        // 2. FALLBACK YouTube Piped
        await reply(`⚠️ MyInstants no see am, trying YouTube...`);
        const yt = await downloadViaYouTube(query);
        buffer = yt.buffer;
        title = yt.title;
        source = "YouTube";
      }

      if (!buffer || buffer.length < 5000) return reply("❌ Downloaded file too small, try again.");

      const safeTitle = String(title).replace(/[<>:"/\\|?*\x00-\x1F]/g, "").trim().slice(0, 80) || query;
      const tmpFile = path.join(os.tmpdir(), `ringtone_${Date.now()}.mp3`);
      fs.writeFileSync(tmpFile, buffer);
      console.log(`[RINGTONE] Sending ${(buffer.length/1024).toFixed(0)}KB via ${source}`);

      await sock.sendMessage(from, {
        audio: fs.readFileSync(tmpFile),
        mimetype: "audio/mpeg",
        fileName: `${safeTitle}.mp3`,
        ptt: false
      }, { quoted: m });

      await sock.sendMessage(from, {
        document: fs.readFileSync(tmpFile),
        mimetype: "audio/mpeg",
        fileName: `${safeTitle}.mp3`
      }, { quoted: m });

      try { fs.unlinkSync(tmpFile); } catch {}

      return reply(
        `✅ *RINGTONE SENT - REAL*\n\n` +
        `🔔 Name: ${safeTitle}\n` +
        `📦 Size: ${(buffer.length/1024).toFixed(0)} KB\n` +
        `🌐 Via: ${source}\n` +
        `📥 First one na audio, second one na file\n` +
        `Set am as ringtone for your phone.\n\n` +
        `🏢 FACELESS TECH`
      );

    } catch (e) {
      console.error("[RINGTONE ERROR]", e);
      return reply(`❌ Failed to download ringtone.\n\n${String(e.message||"").slice(0,200)}\n\nTry:\n.ringtone iphone\n.ringtone samsung\n.ringtone nokia`);
    }
  }
};
