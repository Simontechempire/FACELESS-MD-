"use strict";
// Commands/download/facebook.js - .facebook <link> - REAL DOWNLOAD
// Link REQUIRED. No search, no fake.
// Order: yt-dlp -> fbdown API -> TikWM-style backup

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");

const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64*1024*1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 10000) throw new Error("File too small - " + buf.length + " bytes");
  return buf;
}

async function downloadViaYtdlp(link) {
  const tmp = path.join(os.tmpdir(), `fb_${Date.now()}.mp4`);
  try {
    // yt-dlp handles facebook.com, fb.watch, reels, watch
    await ytdlp(link, {
      output: tmp,
      format: "best[ext=mp4][height<=720]/best[ext=mp4]/best",
      noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
      retries: 2,
      addHeader: ["User-Agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36"],
    });
    if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
    const buf = fs.readFileSync(tmp);
    if (buf.length < 10000) throw new Error("yt-dlp empty");
    return { buffer: buf, title: "Facebook Video", author: "Unknown" };
  } finally {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
  }
}

async function downloadViaApi(link) {
  // Backup API: fbdown / davidcyril-style - try 2 endpoints
  const endpoints = [
    `https://api.davidcyriltech.com/download/facebook?url=${encodeURIComponent(link)}`,
    `https://www.tikwm.com/api/fb?url=${encodeURIComponent(link)}`,
  ];
  for (const apiUrl of endpoints) {
    try {
      const r = await axios.get(apiUrl, { timeout: 30000, headers: HEADERS });
      const d = r.data?.result || r.data?.data || r.data;
      const videoUrl = d?.video || d?.url || d?.download || d?.hd || d?.sd || d?.play;
      if (!videoUrl) continue;
      const buf = await fetchBuffer(videoUrl);
      return { buffer: buf, title: d?.title || "Facebook Video", author: d?.author || "Unknown" };
    } catch {}
  }
  throw new Error("API backup failed");
}

module.exports = {
  name: "facebook",
  aliases: ["fb", "fbdl", "facebookdl", "facebookdownload", "reels"],
  desc: "Download Facebook video - link required, real download",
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

    const link = args.join(" ").trim();

    if (!link) {
      return reply(
        `📘 *FACEBOOK DOWNLOAD - LINK REQUIRED*\n\n` +
        `Usage:\n` +
        `.facebook https://www.facebook.com/watch/?v=123...\n` +
        `.facebook https://fb.watch/xxxx/\n` +
        `.facebook https://www.facebook.com/reel/123...\n\n` +
        `❌ No link = no download.\n` +
        `Copy Facebook link, paste am after .facebook`
      );
    }

    if (!/facebook\.com|fb\.watch|fb\.gg/i.test(link)) {
      return reply(
        `❌ That no be Facebook link.\n\n` +
        `Use:\n` +
        `.facebook https://www.facebook.com/watch/?v=123...\n` +
        `.facebook https://fb.watch/xxxx/\n` +
        `.facebook https://www.facebook.com/reel/123...`
      );
    }

    try {
      await reply(`⏳ Downloading Facebook video...\n🔗 ${link.slice(0, 60)}...`);

      let result = null;
      let source = "";
      let lastErr = "";

      // 1. yt-dlp - BEST for Facebook, handles reels/watch/private-ish public
      try {
        result = await downloadViaYtdlp(link);
        source = "yt-dlp";
        console.log(`[FACEBOOK] yt-dlp OK ${(result.buffer.length/1024/1024).toFixed(2)}MB`);
      } catch (e) {
        lastErr = e.message;
        console.log("[FACEBOOK] yt-dlp fail:", e.message);
        // 2. API Backup
        try {
          result = await downloadViaApi(link);
          source = "FB API Backup";
        } catch (e2) {
          lastErr += " | API: " + e2.message;
        }
      }

      if (!result || result.buffer.length < 10000) throw new Error("Downloaded file too small - " + lastErr);

      if (result.buffer.length > 64*1024*1024) {
        return reply("❌ Video too big (>64MB WhatsApp limit). Try shorter Facebook video / Reel.");
      }

      await sock.sendMessage(from, {
        video: result.buffer,
        mimetype: "video/mp4",
        caption:
          `📘 *FACEBOOK DOWNLOADED - REAL*\n\n` +
          `📝 Title: ${result.title}\n` +
          `👤 Author: ${result.author}\n` +
          `🌐 Via: ${source}\n` +
          `🔗 Link: ${link}\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[FACEBOOK ERROR]", e);
      return reply(
        `❌ Facebook download failed.\n\n` +
        `${String(e.message || "").slice(0, 250)}\n\n` +
        `Check:\n` +
        `• Link na public? Private / Friends-only video no go download\n` +
        `• Link complete? Copy full link from Facebook\n` +
        `• For private video, make am Public first\n` +
        `• Try again in 1 min`
      );
    }
  }
};
