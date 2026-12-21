"use strict";
// Commands/movie.js - FACELESS X MD
// .movie <movie name> - Search YouTube + send full details + download movie/trailer
// .movie search <name> - search only, no download
// Fallback: yt-dlp android -> ytdl-core -> Cobalt

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const ytdl = require("@distube/ytdl-core");
const yts = require("yt-search");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";

function safeName(v) { return String(v || "movie").replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/\s+/g, " ").trim().slice(0, 90) || "movie"; }
function duration(s) {
  if (!Number.isFinite(Number(s))) return "UNKNOWN";
  const n = Math.floor(Number(s));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const sec = n % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}
async function getThumb(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": UA } });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

// 1. yt-dlp with android client - bypasses bot check
async function dlYtdlp(url) {
  const tmp = path.join(os.tmpdir(), `faceless_movie_${Date.now()}.mp4`);
  await ytdlp(url, {
    output: tmp,
    format: "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true, quiet: true, noWarnings: true,
    noCheckCertificates: true,
    extractorArgs: "youtube:player_client=android,web",
    addHeader: ["User-Agent:com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip"],
  });
  if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
  const buf = fs.readFileSync(tmp);
  try { fs.unlinkSync(tmp); } catch {}
  if (buf.length < 1000) throw new Error("yt-dlp empty");
  if (buf.length > MAX_FILE) throw new Error("File > 64MB - WhatsApp limit, try shorter movie/trailer");
  return buf;
}

// 2. ytdl-core fallback
async function dlYtdl(url) {
  const info = await ytdl.getInfo(url, { requestOptions: { headers: { "User-Agent": UA } } });
  const format = ytdl.chooseFormat(info.formats, { quality: "lowestvideo", filter: "videoandaudio" });
  if (!format?.url) throw new Error("ytdl no format");
  const r = await axios.get(format.url, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": UA }, maxContentLength: MAX_FILE });
  const buf = Buffer.from(r.data);
  if (buf.length < 1000) throw new Error("ytdl empty");
  return buf;
}

// 3. Cobalt fallback
async function dlCobalt(url) {
  const r = await axios.post("https://api.cobalt.tools/api/json", { url, videoQuality: "720", filenamePattern: "basic" }, { timeout: 30000, headers: { Accept: "application/json", "Content-Type": "application/json" } });
  const dlUrl = r.data?.url;
  if (!dlUrl) throw new Error("Cobalt no url");
  const f = await axios.get(dlUrl, { responseType: "arraybuffer", timeout: 60000, headers: { "User-Agent": UA }, maxContentLength: MAX_FILE });
  const buf = Buffer.from(f.data);
  if (buf.length < 1000) throw new Error("Cobalt empty");
  return buf;
}

async function downloadMovie(url) {
  const tries = [
    ["yt-dlp android", dlYtdlp],
    ["ytdl-core", dlYtdl],
    ["Cobalt", dlCobalt],
  ];
  let lastErr = null;
  for (const [name, fn] of tries) {
    try { console.log(`[MOVIE] Trying ${name}...`); return await fn(url); }
    catch (e) { console.log(`[MOVIE] ${name} failed:`, e.message); lastErr = e; }
  }
  throw lastErr || new Error("All download methods failed");
}

module.exports = {
  name: "movie",
  aliases: ["movies", "film", "films", "trailer"],
  desc: "Search + download YouTube movies / trailers",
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
        `.movie John Wick 4 full movie\n\n` +
        `Bot go send full details + thumbnail + video.`
      );
    }

    try {
      await reply(`🔎 Searching movie: *${query}*...`);
      const res = await yts(`${query} full movie trailer`);
      const v = res.videos?.[0];
      if (!v) return reply(`❌ No movie found for *${query}*`);

      const caption =
        `🎬 *MOVIE FOUND*\n\n` +
        `📌 Title: *${v.title}*\n` +
        `👤 Channel: *${v.author?.name || "Unknown"}*\n` +
        `⏱️ Duration: *${duration(v.duration?.seconds || v.duration)}*\n` +
        `👁️ Views: *${Number(v.views || 0).toLocaleString()}*\n` +
        `📅 Uploaded: *${v.ago || "Unknown"}*\n` +
        `🔗 Link: ${v.url}\n\n` +
        `⏳ Downloading video...`;

      const thumb = await getThumb(v.thumbnail);
      if (thumb) await sock.sendMessage(from, { image: thumb, caption }, { quoted: m });
      else await sock.sendMessage(from, { text: caption }, { quoted: m });

      // If search only, stop here
      if (sub === "search") return;

      const buf = await downloadMovie(v.url);
      await sock.sendMessage(from, {
        video: buf,
        mimetype: "video/mp4",
        caption: `🎬 *${v.title}*\n👤 ${v.author?.name || "Unknown"}\n⏱️ ${duration(v.duration?.seconds || v.duration)}\n\n© FACELESS X MD`,
        fileName: `${safeName(v.title)}.mp4`,
      }, { quoted: m });

    } catch (e) {
      console.error("[MOVIE]", e);
      return reply(`❌ *Movie download failed*\n\n${String(e.message || e).slice(0, 300)}\n\nTry:\n.movie search ${query}\nThen .download youtube <link>`);
    }
  }
};
