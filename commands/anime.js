"use strict";
// Commands/animevideo.js - FACELESS X MD - FIXED v4
// FIX: yt-dlp format was mp4-only (no audio) + extractorArgs string = exit code 1
// FIX: bv+ba merge, extractorArgs as array, android -> ios -> tv
// FIX: Piped try muxed first, then merge

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const { spawn } = require("child_process");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";
const HEADERS = { "User-Agent": UA };

let FFMPEG_BIN = "ffmpeg";
try {
  const s = require("ffmpeg-static");
  if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG_BIN = s; }
} catch {}

function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG_BIN, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { child.kill("SIGKILL"); reject(new Error("FFmpeg timeout")); }, 90000);
    child.stderr.on("data", d => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    child.on("error", e => { clearTimeout(timer); reject(e); });
    child.on("close", code => { clearTimeout(timer); if (code !== 0) reject(new Error(err.slice(-800) || `FFmpeg ${code}`)); else resolve(true); });
  });
}

const PIPED = [
  "https://piped.video",
  "https://pipedapi.kavin.rocks",
  "https://pipedapi-libre.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.leptons.xyz",
  "https://pipedapi.drgns.space"
];

async function downloadToFile(url, file) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 80 * 1024 * 1024, headers: HEADERS });
  fs.writeFileSync(file, Buffer.from(r.data));
  return file;
}

async function downloadPipedMuxed(videoId) {
  let lastErr = null;
  for (const base of PIPED) {
    const tmp = os.tmpdir();
    const vPath = path.join(tmp, `faceless_av_${Date.now()}_${Math.random().toString(36).slice(2)}_v.mp4`);
    const aPath = path.join(tmp, `faceless_av_${Date.now()}_${Math.random().toString(36).slice(2)}_a.m4a`);
    const outPath = path.join(tmp, `faceless_av_${Date.now()}_${Math.random().toString(36).slice(2)}_out.mp4`);
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const vStreams = r.data?.videoStreams || [];
      const aStreams = r.data?.audioStreams || [];
      if (!vStreams.length) continue;

      // 1. MUXED FIRST - already has sound, no FFmpeg
      const muxed = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false) || vStreams.find(x => !x.videoOnly);
      if (muxed && muxed.url) {
        try {
          const r2 = await axios.get(muxed.url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 80*1024*1024, headers: HEADERS });
          const buf = Buffer.from(r2.data);
          if (buf.length > 10000) return buf;
        } catch {}
      }

      // 2. Merge video-only + audio
      if (!aStreams.length) continue;
      let vs = vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("720p"))
        || vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("480p"))
        || vStreams.find(x => x.mimeType?.includes("mp4"))
        || vStreams[0];
      aStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      let as = aStreams[0];

      console.log("[ANIMEVIDEO] Piped:", base, "video:", vs.quality, "audio:", as.bitrate);
      await downloadToFile(vs.url, vPath);
      await downloadToFile(as.url, aPath);
      await runFFmpeg(["-y", "-i", vPath, "-i", aPath, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-shortest", "-movflags", "+faststart", outPath]);

      const buf = fs.readFileSync(outPath);
      if (buf.length > 1000) return buf;
    } catch (e) {
      lastErr = e;
      console.log("[ANIMEVIDEO] Piped fail:", base, e.message.slice(0, 120));
    } finally {
      for (const p of [vPath, aPath, outPath]) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} }
    }
  }
  throw new Error("Piped failed: " + (lastErr?.message || "no stream").slice(0, 100));
}

// ===== FIXED yt-dlp =====
async function downloadYtdlp(url) {
  const clients = ["android", "ios", "tv"];
  let lastErr = null;
  for (const client of clients) {
    const tmp = path.join(os.tmpdir(), `faceless_anime_${Date.now()}_${client}.mp4`);
    try {
      console.log(`[ANIMEVIDEO yt-dlp] Trying ${client}...`);
      await ytdlp(url, {
        output: tmp,
        // FIXED: bv+ba = video + audio merge
        format: "bv*[height<=720]+ba/best[height<=720]/best",
        mergeOutputFormat: "mp4",
        remuxVideo: "mp4",
        recodeVideo: "mp4",
        noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
        // FIXED: array, one client at a time
        extractorArgs: [`youtube:player_client=${client}`],
        addHeader: ["User-Agent:Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"],
        retries: 2,
        fragmentRetries: 2,
      });
      if (!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
      const buf = fs.readFileSync(tmp);
      try { fs.unlinkSync(tmp); } catch {}
      if (!buf.length || buf.length < 10000) throw new Error("Empty file");
      if (buf.length > 64 * 1024 * 1024) throw new Error("File >64MB");
      console.log(`[ANIMEVIDEO yt-dlp] OK via ${client} - ${(buf.length/1024/1024).toFixed(1)}MB`);
      return buf;
    } catch (e) {
      lastErr = e;
      console.log(`[ANIMEVIDEO yt-dlp Fail ${client}]`, String(e.message||e).slice(0,200));
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    }
  }
  throw new Error("yt-dlp all clients failed: " + String(lastErr?.message||"").slice(0,200));
}

async function downloadVideoSmart(found) {
  const errors = [];
  try { console.log("[ANIMEVIDEO] Trying Piped muxed..."); return await downloadPipedMuxed(found.videoId); }
  catch (e) { errors.push("Piped: " + e.message.slice(0, 80)); }
  try { console.log("[ANIMEVIDEO] Trying yt-dlp..."); return await downloadYtdlp(found.url); }
  catch (e) { errors.push("yt-dlp: " + e.message.slice(0, 120)); }
  throw new Error("All download methods failed. YouTube blocked Render IP.\n" + errors.join(" | "));
}

async function searchAnime(query) {
  const res = await yts(`${query} anime video`);
  const v = res.videos?.[0];
  if (!v) return null;
  return {
    title: v.title,
    author: v.author?.name || "Unknown",
    url: v.url,
    videoId: v.videoId,
    thumbnail: v.thumbnail,
    duration: v.timestamp || "Unknown",
    views: v.views?.toLocaleString?.() || v.views || "Unknown",
    ago: v.ago || "",
  };
}

const CATS = [
  "naruto", "one piece", "dragon ball", "demon slayer", "jujutsu kaisen",
  "attack on titan", "my hero academia", "one punch man", "death note",
  "bleach", "chainsaw man", "spy x family", "tokyo revengers", "solo leveling",
  "black clover", "fairy tail", "hunter x hunter", "boruto", "dragon ball super"
];

const LIST = `🎬 *ANIME VIDEO DOWNLOAD*\n\n*Usage:*\n• .animevideo naruto\n• .animevideo one piece fight\n• .animevideo random\n• .animevideo list\n\n*Popular:*\n${CATS.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n\n© FACELESS X MD`;

module.exports = {
  name: "animevideo",
  aliases: ["animevid", "anime", "animedownload", "anivid"],
  desc: "Download anime videos - FIXED v4",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!sock || !m || !from) return;
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sub = (args[0] || "").toLowerCase();
    const query = args.join(" ").trim();
    if (!query || sub === "list" || sub === "help" || sub === "menu") return reply(LIST);

    try {
      let searchQuery = query;
      if (sub === "random") {
        searchQuery = CATS[Math.floor(Math.random() * CATS.length)];
        await reply(`🎲 Random anime: *${searchQuery}*...\n⏳ Searching...`);
      } else {
        await reply(`🔎 Searching anime video for: *${query}*...`);
      }

      const found = await searchAnime(searchQuery);
      if (!found) return reply("❌ No anime video found. Try another name.");

      const details =
        `🎬 *ANIME VIDEO FOUND*\n\n` +
        `🎞️ Title: *${found.title}*\n` +
        `👤 Channel: *${found.author}*\n` +
        `⏱️ Duration: *${found.duration}*\n` +
        `👀 Views: *${found.views}*\n` +
        `📅 Posted: ${found.ago || "Unknown"}\n` +
        `🔗 Link: ${found.url}\n\n` +
        `⏳ Downloading video with sound...`;

      try {
        if (found.thumbnail) {
          const thumb = await axios.get(found.thumbnail, { responseType: "arraybuffer", timeout: 20000, headers: HEADERS });
          await sock.sendMessage(from, { image: Buffer.from(thumb.data), caption: details }, { quoted: m });
        } else {
          await reply(details);
        }
      } catch { await reply(details); }

      const buf = await downloadVideoSmart(found);
      if (buf.length > 64 * 1024 * 1024) return reply("❌ File too big (>64MB WhatsApp limit), try shorter video.");

      await sock.sendMessage(from, {
        video: buf,
        mimetype: "video/mp4",
        caption: `🎬 *${found.title}*\n👤 ${found.author} | ⏱️ ${found.duration} | 👀 ${found.views}\n\n© FACELESS X MD`,
      }, { quoted: m });

    } catch (e) {
      console.error("[ANIMEVIDEO ERROR]", e);
      return reply(`❌ *Anime Video failed*\n\n${String(e.message || e).slice(0, 350)}\n\nTry again or use: .animevideo random`);
    }
  }
};
