"use strict";
// Commands/download/youtube.js - .youtube <link> - REAL DOWNLOAD
// Link REQUIRED. Order: Piped -> yt-dlp

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");

const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz"];

function extractId(link) {
  const m = link.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

async function downloadViaPiped(videoId) {
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const d = r.data;
      if (!d?.videoStreams?.length) continue;
      // Pick 720p mp4 or lower to stay under 64MB
      const streams = d.videoStreams.filter(s => s.mimeType?.includes("mp4") && (s.height||999) <= 720);
      streams.sort((a,b) => (b.height||0)-(a.height||0));
      const pick = streams[0] || d.videoStreams[0];
      if (!pick?.url) continue;
      const dl = await axios.get(pick.url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64*1024*1024, headers: HEADERS });
      const buf = Buffer.from(dl.data);
      if (buf.length < 10000) continue;
      return { buffer: buf, title: d.title || "YouTube Video", author: d.uploader || "Unknown" };
    } catch {}
  }
  throw new Error("Piped all failed");
}

async function downloadViaYtdlp(link) {
  const tmp = path.join(os.tmpdir(), `yt_${Date.now()}.mp4`);
  try {
    await ytdlp(link, {
      output: tmp,
      format: "best[ext=mp4][height<=720]/best[ext=mp4]/best",
      noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true, retries: 2,
    });
    if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
    const buf = fs.readFileSync(tmp);
    if (buf.length < 10000) throw new Error("yt-dlp empty");
    return { buffer: buf, title: "YouTube Video", author: "Unknown" };
  } finally { try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {} }
}

module.exports = {
  name: "youtube",
  aliases: ["yt", "ytdl", "youtubedl", "ytvideo"],
  desc: "Download YouTube video - link required, real download",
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
        `▶️ *YOUTUBE DOWNLOAD - LINK REQUIRED*\n\n` +
        `Usage:\n` +
        `.youtube https://youtu.be/xxxx\n` +
        `.youtube https://www.youtube.com/watch?v=xxxx\n` +
        `.youtube https://youtube.com/shorts/xxxx\n\n` +
        `❌ No link = no download.`
      );
    }
    if (!/youtube\.com|youtu\.be/i.test(link)) {
      return reply(`❌ That no be YouTube link.\n\nUse:\n.youtube https://youtu.be/xxxx`);
    }

    try {
      await reply(`⏳ Downloading YouTube video (720p)...\n🔗 ${link.slice(0, 60)}...`);
      const videoId = extractId(link);
      let result = null, source = "";
      if (videoId) {
        try { result = await downloadViaPiped(videoId); source = "Piped"; }
        catch (e) { console.log("[YT] Piped fail:", e.message); }
      }
      if (!result) {
        result = await downloadViaYtdlp(link);
        source = "yt-dlp";
      }
      if (!result || result.buffer.length < 10000) throw new Error("Downloaded file too small");
      if (result.buffer.length > 64*1024*1024) return reply("❌ Video too big (>64MB). Try shorter video / Shorts.");
      await sock.sendMessage(from, {
        video: result.buffer, mimetype: "video/mp4",
        caption: `▶️ *YOUTUBE DOWNLOADED - REAL*\n\n📝 Title: ${result.title}\n👤 Author: ${result.author}\n🌐 Via: ${source}\n🔗 Link: ${link}\n\n🏢 FACELESS TECH`
      }, { quoted: m });
    } catch (e) {
      console.error("[YT ERROR]", e);
      return reply(`❌ YouTube download failed.\n\n${String(e.message||"").slice(0,250)}\n\nCheck:\n• Link complete?\n• Video na age-restricted / private? No go download\n• Try Shorts (shorter = faster)`);
    }
  }
};
