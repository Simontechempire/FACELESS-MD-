"use strict";
// Commands/movie.js - FACELESS X MD - MOVIE FIXED v3 - FULL DOWNLOAD
// FIX: yt-dlp format was wrong (mp4 only = no audio, exit code 1)
// FIX: extractorArgs must be array, try android -> ios -> tv
// FIX: Piped try muxed first, then merge

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const HEADERS = { "User-Agent": UA };

let FFMPEG = "ffmpeg";
try { const s = require("ffmpeg-static"); if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG = s; } } catch {}
function runFFmpeg(args) {
  return new Promise((res, rej) => {
    const c = spawn(FFMPEG, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 90000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-500) || `FFmpeg ${code}`)); });
  });
}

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

const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz", "https://pipedapi.drgns.space"];
async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: MAX_FILE, headers: HEADERS });
  return Buffer.from(r.data);
}

// ===== PIPED - Try muxed (with sound) first =====
async function downloadPipedMuxed(videoId) {
  let lastErr = null;
  for (const base of PIPED) {
    const tmp = os.tmpdir();
    const vP = path.join(tmp, `mov_v_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    const aP = path.join(tmp, `mov_a_${Date.now()}_${Math.random().toString(36).slice(2)}.m4a`);
    const oP = path.join(tmp, `mov_o_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const vStreams = r.data?.videoStreams || [];
      const aStreams = r.data?.audioStreams || [];
      if (!vStreams.length) continue;

      // 1. MUXED first - already has video+audio, no FFmpeg needed
      const muxed = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false) || vStreams.find(x => !x.videoOnly);
      if (muxed && muxed.url) {
        try {
          const buf = await fetchBuffer(muxed.url);
          if (buf.length > 10000 && buf.length < MAX_FILE) return buf;
        } catch {}
      }

      // 2. Merge video + audio
      if (!aStreams.length) continue;
      let vs = vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("720p")) || vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("480p")) || vStreams.find(x => x.mimeType?.includes("mp4")) || vStreams[0];
      aStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const as = aStreams[0];
      fs.writeFileSync(vP, await fetchBuffer(vs.url));
      fs.writeFileSync(aP, await fetchBuffer(as.url));
      await runFFmpeg(["-y", "-i", vP, "-i", aP, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-shortest", "-movflags", "+faststart", oP]);
      const out = fs.readFileSync(oP);
      if (out.length > 1000) return out;
    } catch (e) { lastErr = e; console.log("[MOVIE Piped Fail]", base, e.message.slice(0, 80)); }
    finally { for (const p of [vP, aP, oP]) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} } }
  }
  throw new Error("Piped failed: " + (lastErr?.message || "").slice(0, 80));
}

// ===== FIXED yt-dlp - Correct format + clients =====
async function downloadYtdlpLast(url) {
  const clients = ["android", "ios", "tv"];
  let lastErr = null;
  for (const client of clients) {
    const tmp = path.join(os.tmpdir(), `faceless_movie_${Date.now()}_${client}.mp4`);
    try {
      console.log(`[MOVIE yt-dlp] Trying ${client}...`);
      await ytdlp(url, {
        output: tmp,
        // FIXED: bv+ba merge = video + audio, not mp4-only
        format: "bv*[height<=720]+ba/best[height<=720]/best",
        mergeOutputFormat: "mp4",
        remuxVideo: "mp4",
        recodeVideo: "mp4",
        noPlaylist: true,
        quiet: true,
        noWarnings: true,
        noCheckCertificates: true,
        // FIXED: array, one client at a time
        extractorArgs: [`youtube:player_client=${client}`],
        addHeader: ["User-Agent:Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"],
        retries: 2,
        fragmentRetries: 2,
      });
      if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
      const buf = fs.readFileSync(tmp); try { fs.unlinkSync(tmp); } catch {}
      if (buf.length < 10000) throw new Error("yt-dlp empty");
      if (buf.length > MAX_FILE) throw new Error("File > 64MB - WhatsApp limit, try shorter trailer");
      console.log(`[MOVIE yt-dlp] OK via ${client} - ${(buf.length/1024/1024).toFixed(1)}MB`);
      return buf;
    } catch (e) {
      lastErr = e;
      console.log(`[MOVIE yt-dlp Fail ${client}]`, String(e.message||e).slice(0,200));
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
    }
  }
  throw new Error("yt-dlp all clients failed: " + String(lastErr?.message||"").slice(0,200));
}

async function downloadMovie(found) {
  const errors = [];
  try { return await downloadPipedMuxed(found.videoId); } catch (e) { errors.push("Piped: "+e.message.slice(0,80)); console.log("[MOVIE] Piped failed, trying yt-dlp"); }
  try { return await downloadYtdlpLast(found.url); } catch (e) { errors.push("yt-dlp: "+e.message.slice(0,120)); throw new Error(errors.join(" | ")); }
}

module.exports = {
  name: "movie",
  aliases: ["movies", "film", "films", "trailer"],
  desc: "Search + download movie trailer / video - FIXED v3",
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
        `Bot go send full details + poster + trailer video.`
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

      const buf = await downloadMovie(v);
      await sock.sendMessage(from, {
        video: buf,
        mimetype: "video/mp4",
        caption: `🎬 *${omdb?.Title || v.title}*\n👤 ${v.author?.name || "Unknown"} | ⏱️ ${duration(v.duration)}\n\n© FACELESS X MD`,
        fileName: `${safeName(omdb?.Title || v.title)}.mp4`,
      }, { quoted: m });

    } catch (e) {
      console.error("[MOVIE]", e);
      return reply(`❌ *Movie download failed*\n\n${String(e.message || e).slice(0, 300)}\n\nTry:\n.movie search ${query}\nThen .play ${query} trailer`);
    }
  }
};
