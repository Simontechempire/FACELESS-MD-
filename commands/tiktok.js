"use strict";
// Commands/download/tiktok.js - .tiktok <link> - REAL DOWNLOAD
// Link required - no search, real video file
// FIX: yt-dlp + TikWM backup, size + mp4 check

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");

const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
const MAX_FILE = 64 * 1024 * 1024;

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: MAX_FILE, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 10000) throw new Error("File too small - " + buf.length);
  return buf;
}

async function downloadViaYtdlp(url) {
  const tmp = path.join(os.tmpdir(), `tiktok_${Date.now()}.mp4`);
  try {
    await ytdlp(url, {
      output: tmp,
      format: "best[ext=mp4]/best",
      noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
      retries: 2,
    });
    if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
    const buf = fs.readFileSync(tmp);
    if (buf.length < 10000) throw new Error("yt-dlp empty");
    if (buf.length > MAX_FILE) throw new Error("File >64MB");
    return { buffer: buf, title: "", author: "", source: "yt-dlp" };
  } finally { try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {} }
}

async function downloadViaTikWM(url) {
  const r = await axios.get(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
  const data = r.data?.data;
  if (!data) throw new Error("TikWM no data - link may be private");
  const videoUrl = data.play || data.wmplay;
  if (!videoUrl) throw new Error("TikWM no video url");
  const buf = await fetchBuffer(videoUrl);
  return {
    buffer: buf,
    title: data.title || "",
    author: data.author?.nickname || data.author?.unique_id || "",
    cover: data.cover || data.ai_dynamic_cover || null,
    source: "TikWM"
  };
}

async function downloadViaTikCDN(url) {
  // Backup 3: tikcdn / tikwm v2
  const r = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
  const data = r.data?.data;
  if (!data?.play) throw new Error("TikCDN no video");
  const buf = await fetchBuffer(data.play);
  return { buffer: buf, title: data.title || "", author: data.author?.nickname || "", source: "TikWM v2" };
}

module.exports = {
  name: "tiktok",
  aliases: ["tt", "tiktokdl", "ttdl", "tiktokdownload"],
  desc: "Download TikTok video - link required, real file",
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
        `🎵 *TIKTOK DOWNLOAD - LINK REQUIRED*\n\n` +
        `Usage:\n` +
        `.tiktok https://www.tiktok.com/@user/video/123...\n` +
        `.tiktok https://vt.tiktok.com/xxxx/\n\n` +
        `❌ No search - you must send link.\n` +
        `Copy TikTok link → Share → Copy Link → Paste here.`
      );
    }

    if (!/tiktok\.com|vt\.tiktok\.com/i.test(link)) {
      return reply(`❌ That no be TikTok link.\n\nSend real TikTok link like:\n.tiktok https://www.tiktok.com/@user/video/123...`);
    }

    try {
      await reply(`⏳ Downloading TikTok video...\n🔗 ${link.slice(0, 80)}`);

      let result = null;
      let lastErr = "";

      // 1. TikWM FIRST - fastest + most reliable for TikTok
      try {
        console.log("[TIKTOK] Trying TikWM...");
        result = await downloadViaTikWM(link);
        console.log(`[TIKTOK] TikWM OK ${(result.buffer.length/1024/1024).toFixed(1)}MB`);
      } catch (e) {
        lastErr = "TikWM: " + e.message.slice(0, 80);
        console.log("[TIKTOK] TikWM fail:", e.message);
      }

      // 2. yt-dlp
      if (!result) {
        try {
          console.log("[TIKTOK] Trying yt-dlp...");
          await reply("⚠️ TikWM fail, trying yt-dlp...");
          result = await downloadViaYtdlp(link);
        } catch (e) {
          lastErr += " | yt-dlp: " + e.message.slice(0, 80);
          console.log("[TIKTOK] yt-dlp fail:", e.message);
        }
      }

      // 3. TikCDN backup
      if (!result) {
        try {
          result = await downloadViaTikCDN(link);
        } catch (e) {
          lastErr += " | TikCDN: " + e.message.slice(0, 80);
        }
      }

      if (!result) throw new Error(lastErr || "All methods failed");

      await sock.sendMessage(from, {
        video: result.buffer,
        mimetype: "video/mp4",
        caption:
          `🎵 *TIKTOK DOWNLOADED - REAL*\n\n` +
          `${result.title ? `📝 Title: ${result.title.slice(0, 100)}\n` : ``}` +
          `${result.author ? `👤 Author: @${result.author}\n` : ``}` +
          `📦 Size: ${(result.buffer.length / 1024 / 1024).toFixed(1)} MB\n` +
          `🌐 Via: ${result.source}\n` +
          `🔗 Link: ${link}\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[TIKTOK ERROR]", e);
      return reply(
        `❌ TikTok download failed.\n\n${String(e.message || "").slice(0, 250)}\n\n` +
        `Make sure:\n` +
        `• Link na public video (no be private / friends only)\n` +
        `• Copy full link from TikTok Share → Copy Link\n` +
        `• Try again`
      );
    }
  }
};
