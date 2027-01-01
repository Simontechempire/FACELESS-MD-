"use strict";
// Commands/movie.js - FACELESS X MD - MOVIE FIXED v5 - Cobalt NEW API + 360p
// FIX: Old Cobalt /api/json = 404. New Cobalt = https://api.cobalt.tools/ + new payload
// FIX: 720p too big >64MB. Now 360p = 15-30MB, e go send.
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

// ===== FIX: Check size BEFORE download, reject HTML, follow redirect =====
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 120000, maxContentLength: MAX_FILE + 5 * 1024 * 1024, maxRedirects: 5, headers: HEADERS });
  const buf = Buffer.from(r.data);
  const ct = String(r.headers["content-type"] || "");
  if (ct.includes("text/html") || ct.includes("application/json")) {
    const head = buf.slice(0, 200).toString("utf8").toLowerCase();
    if (head.includes("<html") || head.includes("error")) throw new Error("Got HTML / error page, not video");
  }
  if (buf.length < 10000) throw new Error("File too small");
  if (buf.length > MAX_FILE) throw new Error(`File too big ${(buf.length / 1024 / 1024).toFixed(1)}MB > 64MB. Try 360p`);
  return buf;
}

// ===== 1. COBALT NEW API - PRIMARY, most stable =====
// Old: POST https://api.cobalt.tools/api/json { vQuality: "720" } = 404
// New: POST https://api.cobalt.tools/ { downloadMode: "auto", videoQuality: "360", filenameStyle: "basic" }
async function downloadCobalt(videoUrl) {
  const bases = ["https://api.cobalt.tools", "https://cobalt-api.kavin.rocks", "https://api.cobalt.tools/api/json"];
  for (const base of bases) {
    try {
      const isOld = base.endsWith("/api/json");
      const payload = isOld
        ? { url: videoUrl, vQuality: "360", filenamePattern: "basic" }
        : { url: videoUrl, downloadMode: "auto", videoQuality: "360", filenameStyle: "basic", youtubeVideoCodec: "h264" };
      const r = await axios.post(base, payload, {
        timeout: 40000,
        headers: { ...HEADERS, "Content-Type": "application/json", "Accept": "application/json" }
      });
      // New Cobalt returns: { status: "tunnel" | "redirect", url: "..." }
      // Old returns: { url: "..." }
      const url = r.data?.url;
      if (!url) { console.log("[MOVIE Cobalt No URL]", base, JSON.stringify(r.data).slice(0, 200)); continue; }
      const buf = await fetchBuffer(url);
      if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Cobalt 360p" };
    } catch (e) { console.log("[MOVIE Cobalt Fail]", base, e.response?.status || e.message.slice(0, 80)); }
  }
  throw new Error("Cobalt failed - all endpoints 404 / no URL");
}

// ===== 2. PIPED - Updated instances, 360p only =====
const PIPED = ["https://piped.video", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.kavin.rocks"];
async function downloadPiped(videoId) {
  let lastErr = null;
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const vStreams = r.data?.videoStreams || [];
      if (!vStreams.length) continue;
      // 360p muxed first - video+audio together, small size
      const muxed360 = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false && (x.quality === "360p" || x.height === 360));
      const muxedLow = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false && (x.height || 999) <= 480);
      const muxed = muxed360 || muxedLow || vStreams.find(x => !x.videoOnly);
      if (muxed?.url) {
        try {
          const buf = await fetchBuffer(muxed.url);
          if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Piped 360p" };
        } catch {}
      }
    } catch (e) { lastErr = e; console.log("[MOVIE Piped Fail]", base, e.response?.status || e.message.slice(0, 80)); }
  }
  throw new Error("Piped failed: " + (lastErr?.message || "").slice(0, 80));
}

// ===== 3. INVIDIOUS - Updated instances, 360p only =====
const INVIDIOUS = ["https://inv.nadeko.net", "https://invidious.privacyredirect.com", "https://iv.datura.network", "https://invidious.jing.rocks", "https://inv.us.projectsegfault.net"];
async function downloadInvidious(videoId) {
  let lastErr = null;
  for (const base of INVIDIOUS) {
    try {
      const r = await axios.get(`${base}/api/v1/videos/${videoId}`, { timeout: 15000, headers: HEADERS });
      const formats = r.data?.formatStreams || [];
      // 360p muxed first
      const pick = formats.find(f => f.type?.includes("mp4") && (f.height === 360 || f.resolution === "360p")) ||
                   formats.filter(f => f.type?.includes("mp4") && (f.height || 999) <= 480).sort((a,b) => (a.height||0)-(b.height||0))[0] ||
                   formats[0];
      if (!pick?.url) continue;
      const buf = await fetchBuffer(pick.url);
      if (buf.length > 10000 && buf.length < MAX_FILE) return { buffer: buf, source: "Invidious 360p" };
    } catch (e) { lastErr = e; console.log("[MOVIE Invidious Fail]", base, e.response?.status || e.message.slice(0, 80)); }
  }
  throw new Error("Invidious failed: " + (lastErr?.message || "").slice(0, 80));
}

// ===== 4. NEW FALLBACK: SaveTube API - No key =====
async function downloadSaveTube(videoUrl) {
  try {
    const r = await axios.post("https://api.savetube.me/download", { url: videoUrl, quality: "360" }, { timeout: 30000, headers: { ...HEADERS, "Content-Type": "application/json" } });
    const url = r.data?.url || r.data?.data?.url;
    if (!url) throw new Error("SaveTube no URL");
    const buf = await fetchBuffer(url);
    return { buffer: buf, source: "SaveTube 360p" };
  } catch (e) { throw new Error("SaveTube failed: " + e.message.slice(0, 80)); }
}

async function downloadMovie(found) {
  const errors = [];
  // Cobalt first - most stable now
  try { return await downloadCobalt(found.url); } catch (e) { errors.push("Cobalt: " + e.message.slice(0, 80)); }
  try { return await downloadPiped(found.videoId); } catch (e) { errors.push("Piped: " + e.message.slice(0, 80)); }
  try { return await downloadInvidious(found.videoId); } catch (e) { errors.push("Invidious: " + e.message.slice(0, 80)); }
  try { return await downloadSaveTube(found.url); } catch (e) { errors.push("SaveTube: " + e.message.slice(0, 80)); }
  throw new Error(errors.join(" | "));
}

module.exports = {
  name: "movie",
  aliases: ["movies", "film", "films", "trailer"],
  desc: "Search + download movie trailer - FIXED v5 Cobalt NEW + 360p",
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
      return reply(`🎬 *MOVIE DOWNLOAD*\n\nUsage:\n.movie <movie name>\n.movie search <movie name> - details only\n.movie Avengers\n.movie John Wick 4\n\nBot go send details + poster + REAL trailer video (not full movie).`);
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
        caption += `🎥 *TRAILER*\n⏱️ Duration: *${duration(v.duration)}*\n👁️ Views: *${Number(v.views || 0).toLocaleString()}*\n📅 Uploaded: *${v.ago || "Unknown"}*\n🔗 Link: ${v.url}\n\n⏳ Downloading trailer video (360p, small size)...`;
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
      // FIX: If download fail, still give user link to download manually, no just error
      return reply(`❌ *Movie trailer download failed*\n\n${String(e.message || e).slice(0, 300)}\n\nAll 4 APIs failed (Cobalt + Piped + Invidious + SaveTube).\nTry:\n.movie search ${query}\nThen try another movie name\nOr open YouTube link from details above to watch trailer.`);
    }
  }
};
