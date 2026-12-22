"use strict";
// Commands/movie.js - FACELESS X MD - MOVIE FIXED v4 - NO yt-dlp
// FIX: Removed yt-dlp-exec - binary missing on Render, always exit code 1
// FIX: Removed dead Piped pipedapi.drgns.space - ENOTFOUND
// NEW: Piped (working only) -> Invidious -> Cobalt (external server, no Render IP block)
// REAL: Trailer only - full 2hr movie no fit for WhatsApp 64MB + copyright

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const yts = require("yt-search");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const HEADERS = { "User-Agent": UA };

function safeName(v) { return String(v || "movie").replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/\s+/g, " ").trim().slice(0, 90) || "movie"; }
function duration(v) {
  if (typeof v === "string") return v;
  if (typeof v === "number") {
    const n = Math.floor(v); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  if (v?.timestamp) return v.timestamp;
  if (Number.isFinite(Number(v?.seconds))) return duration(Number(v.seconds));
  return "UNKNOWN";
}
async function getThumb(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: HEADERS });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}
async function getOMDB(query) {
  try {
    const r = await axios.get(`https://www.omdbapi.com/?t=${encodeURIComponent(query)}&apikey=trilogy`, { timeout: 10000, headers: HEADERS });
    if (r.data && r.data.Response === "True") return r.data;
  } catch {}
  return null;
}
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: MAX_FILE, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 10000) throw new Error("File too small");
  return buf;
}

// ===== 1. PIPED - WORKING INSTANCES ONLY, dead one removed =====
const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz"];
async function downloadPiped(videoId) {
  let lastErr = null;
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const vStreams = r.data?.videoStreams || [];
      if (!vStreams.length) continue;
      // MUXED first - video+audio together, no FFmpeg needed
      const muxed = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false) || vStreams.find(x => !x.videoOnly);
      if (muxed?.url) {
        try {
          const buf = await fetchBuffer(muxed.url);
          if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Piped" };
        } catch {}
      }
      // Fallback: lowest mp4 video-only still better than nothing? Skip - need audio, try next instance
    } catch (e) { lastErr = e; console.log("[MOVIE Piped Fail]", base, e.message.slice(0, 80)); }
  }
  throw new Error("Piped failed: " + (lastErr?.message || "").slice(0, 80));
}

// ===== 2. INVIDIOUS - YouTube mirror, no Render IP =====
const INVIDIOUS = ["https://inv.nadeko.net", "https://invidious.privacyredirect.com", "https://iv.datura.network", "https://invidious.jing.rocks"];
async function downloadInvidious(videoId) {
  let lastErr = null;
  for (const base of INVIDIOUS) {
    try {
      const r = await axios.get(`${base}/api/v1/videos/${videoId}`, { timeout: 15000, headers: HEADERS });
      const formats = r.data?.formatStreams || [];
      // formatStreams = muxed video+audio
      const pick = formats.filter(f => f.type?.includes("mp4")).sort((a,b) => (b.width||0)-(a.width||0)).find(f => (f.width||999) <= 720) || formats[0];
      if (!pick?.url) continue;
      const buf = await fetchBuffer(pick.url);
      if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Invidious" };
    } catch (e) { lastErr = e; console.log("[MOVIE Invidious Fail]", base, e.message.slice(0, 80)); }
  }
  throw new Error("Invidious failed: " + (lastErr?.message || "").slice(0, 80));
}

// ===== 3. COBALT - External server downloads YouTube for you, bypass Render IP =====
async function downloadCobalt(videoUrl) {
  const bases = ["https://api.cobalt.tools", "https://cobalt-api.kavin.rocks"];
  for (const base of bases) {
    try {
      const r = await axios.post(`${base}/api/json`, { url: videoUrl, vQuality: "720", filenamePattern: "basic" }, { timeout: 30000, headers: { ...HEADERS, "Content-Type": "application/json", "Accept": "application/json" } });
      const url = r.data?.url;
      if (!url) continue;
      const buf = await fetchBuffer(url);
      if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Cobalt" };
    } catch (e) { console.log("[MOVIE Cobalt Fail]", base, e.message.slice(0, 80)); }
  }
  throw new Error("Cobalt failed");
}

async function downloadMovie(found) {
  const errors = [];
  try { return await downloadPiped(found.videoId); } catch (e) { errors.push("Piped: " + e.message.slice(0, 80)); }
  try { return await downloadInvidious(found.videoId); } catch (e) { errors.push("Invidious: " + e.message.slice(0, 80)); }
  try { return await downloadCobalt(found.url); } catch (e) { errors.push("Cobalt: " + e.message.slice(0, 80)); }
  throw new Error(errors.join(" | "));
}

module.exports = {
  name: "movie",
  aliases: ["movies", "film", "films", "trailer"],
  desc: "Search + download movie trailer - FIXED v4 no yt-dlp",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply || m?.reply; }
    if (!sock || !m || !from) return;
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sub = String(args[0] || "").toLowerCase();
    const query = (sub === "search" ? args.slice(1).join(" ") : args.join(" ")).trim();
    if (!query) {
      return reply(
        `🎬 *MOVIE DOWNLOAD*\n\n` +
        `Usage:\n` +
        `.movie <movie name>\n` +
        `.movie search <movie name> - details only\n` +
        `.movie Avengers\n` +
        `.movie John Wick 4\n\n` +
        `Bot go send details + poster + REAL trailer video (not full movie).`
      );
    }

    try {
      await reply(`🔎 Searching movie: *${query}*...`);
      const [omdb, res] = await Promise.all([
        getOMDB(query),
        yts(`${query} official trailer`)
      ]);
      const v = res.videos?.[0];
      if (!v && !omdb) return reply(`❌ No movie found for *${query}*`);

      let caption = `🎬 *MOVIE FOUND*\n\n`;
      if (omdb) {
        caption += `📌 Title: *${omdb.Title}*\n📅 Year: *${omdb.Year}*\n⭐ Rating: *${omdb.imdbRating || "N/A"} / 10*\n🎭 Genre: *${omdb.Genre || "N/A"}*\n⏱️ Runtime: *${omdb.Runtime || "N/A"}*\n👤 Director: *${omdb.Director || "N/A"}*\n🎭 Cast: *${omdb.Actors || "N/A"}*\n📝 Plot: ${omdb.Plot || "N/A"}\n\n`;
      } else if (v) {
        caption += `📌 Title: *${v.title}*\n👤 Channel: *${v.author?.name || "Unknown"}*\n`;
      }
      if (v) {
        caption += `🎥 *TRAILER*\n⏱️ Duration: *${duration(v.duration)}*\n👁️ Views: *${Number(v.views || 0).toLocaleString()}*\n📅 Uploaded: *${v.ago || "Unknown"}*\n🔗 Link: ${v.url}\n\n⏳ Downloading trailer video...`;
      }

      let poster = null;
      if (omdb?.Poster && omdb.Poster !== "N/A") poster = await getThumb(omdb.Poster);
      if (!poster && v?.thumbnail) poster = await getThumb(v.thumbnail);
      if (poster) await sock.sendMessage(from, { image: poster, caption }, { quoted: m });
      else await sock.sendMessage(from, { text: caption }, { quoted: m });

      if (sub === "search") return;
      if (!v) return reply("⚠️ No trailer found on YouTube for this movie.");

      const result = await downloadMovie(v);
      await sock.sendMessage(from, {
        video: result.buffer,
        mimetype: "video/mp4",
        caption: `🎬 *${omdb?.Title || v.title} - TRAILER*\n👤 ${v.author?.name || "Unknown"} | ⏱️ ${duration(v.duration)} | Via ${result.source}\n\n© FACELESS X MD`,
        fileName: `${safeName(omdb?.Title || v.title)}-trailer.mp4`,
      }, { quoted: m });

    } catch (e) {
      console.error("[MOVIE]", e);
      return reply(`❌ *Movie trailer download failed*\n\n${String(e.message || e).slice(0, 300)}\n\nTry:\n.movie search ${query}\nThen try another movie name`);
    }
  }
};
