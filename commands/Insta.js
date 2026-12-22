"use strict";
// Commands/download/instagram.js - .instagram <link> - REAL DOWNLOAD
// Link REQUIRED. No fake.
// Order: yt-dlp -> TikWM IG API -> Backup

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");

const HEADERS = { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1" };

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64*1024*1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 10000) throw new Error("File too small - " + buf.length + " bytes");
  return buf;
}

async function downloadViaYtdlp(link) {
  const tmp = path.join(os.tmpdir(), `ig_${Date.now()}.mp4`);
  const tmpImg = path.join(os.tmpdir(), `ig_${Date.now()}.jpg`);
  try {
    // Try video first
    await ytdlp(link, {
      output: tmp,
      format: "best[ext=mp4][height<=720]/best[ext=mp4]/best",
      noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
      retries: 2,
    });
    if (fs.existsSync(tmp)) {
      const buf = fs.readFileSync(tmp);
      if (buf.length > 10000) return { buffer: buf, type: "video", title: "Instagram Media" };
    }
    throw new Error("yt-dlp no video - maybe na image post");
  } finally {
    try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    try { if (fs.existsSync(tmpImg)) fs.unlinkSync(tmpImg); } catch {}
  }
}

async function downloadViaApi(link) {
  // TikWM IG endpoint + backup
  const endpoints = [
    `https://www.tikwm.com/api/instagram?url=${encodeURIComponent(link)}`,
    `https://api.davidcyriltech.com/download/instagram?url=${encodeURIComponent(link)}`,
  ];
  for (const apiUrl of endpoints) {
    try {
      const r = await axios.get(apiUrl, { timeout: 30000, headers: HEADERS });
      const d = r.data?.data || r.data?.result || r.data;
      const list = d?.images || d?.videos || d?.medias || [];
      // Single video/image url formats
      const videoUrl = d?.play || d?.video || d?.url || d?.download || (Array.isArray(list) && list[0]?.play) || (Array.isArray(list) && list[0]?.url);
      if (!videoUrl) continue;
      const buf = await fetchBuffer(videoUrl);
      const isVideo = videoUrl.includes(".mp4") || d?.type === "video";
      return { buffer: buf, type: isVideo ? "video" : "image", title: d?.title || "Instagram Media" };
    } catch {}
  }
  throw new Error("API backup failed");
}

module.exports = {
  name: "instagram",
  aliases: ["ig", "igdl", "instagramdl", "instadl"],
  desc: "Download Instagram Reel/Post - link required, real download",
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
        `📸 *INSTAGRAM DOWNLOAD - LINK REQUIRED*\n\n` +
        `Usage:\n` +
        `.instagram https://www.instagram.com/reel/xxxx/\n` +
        `.instagram https://www.instagram.com/p/xxxx/\n\n` +
        `❌ No link = no download.`
      );
    }
    if (!/instagram\.com/i.test(link)) {
      return reply(`❌ That no be Instagram link.\n\nUse:\n.instagram https://www.instagram.com/reel/xxxx/`);
    }

    try {
      await reply(`⏳ Downloading Instagram media...\n🔗 ${link.slice(0, 60)}...`);

      let result = null, source = "", lastErr = "";
      try {
        result = await downloadViaYtdlp(link);
        source = "yt-dlp";
        console.log(`[IG] yt-dlp OK ${(result.buffer.length/1024/1024).toFixed(2)}MB`);
      } catch (e) {
        lastErr = e.message;
        console.log("[IG] yt-dlp fail:", e.message);
        try { result = await downloadViaApi(link); source = "IG API Backup"; }
        catch (e2) { lastErr += " | API: " + e2.message; }
      }

      if (!result || result.buffer.length < 10000) throw new Error("Downloaded file too small - " + lastErr);
      if (result.buffer.length > 64*1024*1024) return reply("❌ Media too big (>64MB). Try shorter Reel.");

      if (result.type === "video") {
        await sock.sendMessage(from, {
          video: result.buffer, mimetype: "video/mp4",
          caption: `📸 *INSTAGRAM DOWNLOADED - REAL*\n\n🌐 Via: ${source}\n🔗 Link: ${link}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      } else {
        await sock.sendMessage(from, {
          image: result.buffer,
          caption: `📸 *INSTAGRAM DOWNLOADED - REAL*\n\n🌐 Via: ${source}\n🔗 Link: ${link}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      }
    } catch (e) {
      console.error("[IG ERROR]", e);
      return reply(
        `❌ Instagram download failed.\n\n${String(e.message||"").slice(0,250)}\n\n` +
        `Check:\n• Link na public? Private account no go download\n• Link complete?\n• Try again in 1 min`
      );
    }
  }
};
