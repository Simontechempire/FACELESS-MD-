"use strict";
// Commands/play.js - FACELESS X MD - PLAY MUSIC - FIXED v5 RENDER-SAFE
// FIX: YouTube first = Render IP blocked. Now Audius + Saavn first (no block)
// NO PREVIEW - Full audio only, <400KB rejected

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_SIZE = 80 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const HEADERS = { "User-Agent": UA };

function safeTitle(v) { return String(v || "faceless-audio").replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim().slice(0, 70) || "faceless-audio"; }
function duration(s) { if (!Number.isFinite(Number(s))) return "UNKNOWN"; const n = Math.floor(Number(s)); const h = Math.floor(n / 3600); const m = Math.floor((n % 3600) / 60); const sec = n % 60; return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`; }
function getMime(ext) {
  const e = String(ext || "m4a").toLowerCase();
  const t = { mp3: "audio/mpeg", m4a: "audio/mp4", mp4: "audio/mp4", webm: "audio/webm", opus: "audio/ogg; codecs=opus", ogg: "audio/ogg", aac: "audio/aac", flac: "audio/flac", wav: "audio/wav" };
  return t[e] || "audio/mp4";
}

async function ytSearch(query) {
  try {
    const res = await yts(query);
    const v = res.videos?.[0];
    if (!v) return null;
    return {
      id: v.videoId,
      title: v.title || "Unknown title",
      url: v.url || `https://www.youtube.com/watch?v=${v.videoId}`,
      author: v.author?.name || "Unknown",
      duration: v.duration?.timestamp || duration(v.duration?.seconds),
      durationSec: v.duration?.seconds || 0,
      views: Number(v.views || 0),
      thumbnail: v.thumbnail || null
    };
  } catch { return null; }
}

// ---------------- 1: AUDIUS - FREE, NO BLOCK ON RENDER - TRY FIRST ----------------
async function downloadAudius(query) {
  const hosts = ["https://discoveryprovider.audius.co", "https://discoveryprovider2.audius.co", "https://discoveryprovider3.audius.co"];
  for (const host of hosts) {
    try {
      const r = await axios.get(`${host}/v1/tracks/search`, { params: { query, limit: 5 }, timeout: 20000, headers: HEADERS });
      const tracks = r.data?.data || [];
      for (const t of tracks) {
        if (!t?.id) continue;
        try {
          const dl = await axios.get(`${host}/v1/tracks/${t.id}/stream`, { responseType: "arraybuffer", timeout: 90000, headers: HEADERS, maxContentLength: MAX_SIZE });
          const buf = Buffer.from(dl.data);
          if (buf.length < 400 * 1024) continue;
          return { buffer: buf, extension: "mp3", mimetype: getMime("mp3"), source: "Audius FULL", title: t.title, artist: t.user?.handle || t.user?.name || "Unknown", durationSec: t.duration || 0, thumbnail: t.artwork?.["1000x1000"] || t.artwork?.["480x480"] || null };
        } catch {}
      }
    } catch (e) { console.log("[PLAY Audius Fail]", host, e.message.slice(0, 80)); }
  }
  throw new Error("Audius failed");
}

// ---------------- 2: SAAVN - NO BLOCK, FULL SONG ----------------
async function downloadSaavn(query) {
  const bases = ["https://saavn.dev/api", "https://saavn.me"];
  for (const base of bases) {
    try {
      const r = await axios.get(`${base}/search/songs`, { params: { query }, timeout: 20000, headers: HEADERS });
      const results = r.data?.data?.results || r.data?.results || [];
      for (const s of results.slice(0, 3)) {
        const urls = s.downloadUrl || s.download_url || [];
        const best = Array.isArray(urls) ? (urls[urls.length - 1]?.url || urls[urls.length - 1]?.link) : urls;
        if (!best) continue;
        try {
          const dl = await axios.get(best, { responseType: "arraybuffer", timeout: 90000, headers: HEADERS, maxContentLength: MAX_SIZE });
          const buf = Buffer.from(dl.data);
          if (buf.length < 400 * 1024) continue;
          const artist = Array.isArray(s.artists?.primary) ? s.artists.primary.map(a => a.name).join(", ") : (s.primaryArtists || "Unknown");
          return { buffer: buf, extension: "mp3", mimetype: getMime("mp3"), source: "Saavn FULL", title: s.name || s.title, artist, durationSec: s.duration || 0, thumbnail: s.image?.[2]?.url || s.image?.[2]?.link || null };
        } catch {}
      }
    } catch (e) { console.log("[PLAY Saavn Fail]", base, e.message.slice(0, 80)); }
  }
  throw new Error("Saavn failed");
}

// ---------------- 3: PIPED - FULL ----------------
const PIPED = [
  "https://piped.video",
  "https://pipedapi.kavin.rocks",
  "https://pipedapi-libre.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.leptons.xyz",
  "https://pipedapi.drgns.space",
  "https://api.piped.yt",
  "https://pipedapi.reallyaweso.me"
];
async function downloadPiped(videoId) {
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const streams = r.data?.audioStreams || [];
      if (!streams.length) continue;
      streams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      for (const s of streams.slice(0, 3)) {
        try {
          const dl = await axios.get(s.url, { responseType: "arraybuffer", timeout: 90000, headers: HEADERS, maxContentLength: MAX_SIZE });
          const buf = Buffer.from(dl.data);
          if (buf.length < 400 * 1024) continue;
          return { buffer: buf, extension: "m4a", mimetype: getMime("m4a"), source: "Piped FULL" };
        } catch {}
      }
    } catch (e) { console.log("[PLAY Piped Fail]", base, e.message.slice(0, 80)); continue; }
  }
  throw new Error("Piped failed");
}

// ---------------- 4: INVIDIOUS ----------------
const INVIDIOUS = [
  "https://inv.nadeko.net",
  "https://invidious.privacyredirect.com",
  "https://iv.datura.network",
  "https://invidious.jing.rocks",
  "https://inv.us.projectsegfau.lt"
];
async function downloadInvidious(videoId) {
  for (const base of INVIDIOUS) {
    try {
      const r = await axios.get(`${base}/api/v1/videos/${videoId}`, { timeout: 15000, headers: HEADERS });
      const formats = r.data?.adaptiveFormats || [];
      const audios = formats.filter(f => f.type?.startsWith("audio/"));
      if (!audios.length) continue;
      audios.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const dl = await axios.get(audios[0].url, { responseType: "arraybuffer", timeout: 90000, headers: HEADERS, maxContentLength: MAX_SIZE });
      const buf = Buffer.from(dl.data);
      if (buf.length < 400 * 1024) continue;
      return { buffer: buf, extension: "m4a", mimetype: getMime("m4a"), source: "Invidious FULL" };
    } catch (e) { console.log("[PLAY Invidious Fail]", base, e.message.slice(0, 80)); continue; }
  }
  throw new Error("Invidious failed");
}

// ---------------- 5: yt-dlp LAST - Try 3 clients ----------------
async function downloadYtdlpLast(videoUrl) {
  const clients = ["android", "ios", "web"];
  for (const client of clients) {
    const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "faceless-yt-"));
    try {
      const outTpl = path.join(tmpDir, "audio.%(ext)s");
      await ytdlp(videoUrl, {
        noWarnings: true, noPlaylist: true, noPart: true,
        format: "bestaudio[ext=m4a]/bestaudio/best",
        output: outTpl,
        extractorArgs: `youtube:player_client=${client}`,
        addHeader: ["User-Agent:Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"],
      });
      const files = await fs.promises.readdir(tmpDir);
      const f = files.find(x => x.startsWith("audio.") && !x.endsWith(".part"));
      if (!f) continue;
      const fp = path.join(tmpDir, f);
      const stat = await fs.promises.stat(fp);
      if (!stat.size || stat.size < 400 * 1024) continue;
      if (stat.size > MAX_SIZE) continue;
      const buf = await fs.promises.readFile(fp);
      const ext = path.extname(f).slice(1) || "m4a";
      return { buffer: buf, extension: ext, mimetype: getMime(ext), source: `YouTube FULL (${client})` };
    } catch (e) { console.log("[PLAY yt-dlp Fail]", client, e.message.slice(0, 120)); }
    finally { await fs.promises.rm(tmpDir, { recursive: true, force: true }).catch(() => {}); }
  }
  throw new Error("yt-dlp all clients failed");
}

async function downloadAudio(video, query) {
  const errors = [];
  // NEW ORDER: Audius -> Saavn -> Piped -> Invidious -> yt-dlp
  try { const a = await downloadAudius(query); if (video && !a.title) a.title = video.title; return a; } catch (e) { errors.push("Audius: " + e.message.slice(0, 60)); }
  try { const s = await downloadSaavn(query); return s; } catch (e) { errors.push("Saavn: " + e.message.slice(0, 60)); }
  if (video?.id) {
    try { return await downloadPiped(video.id); } catch (e) { errors.push("Piped: " + e.message.slice(0, 60)); }
    try { return await downloadInvidious(video.id); } catch (e) { errors.push("Invidious: " + e.message.slice(0, 60)); }
    try { return await downloadYtdlpLast(video.url); } catch (e) { errors.push("yt-dlp: " + e.message.slice(0, 60)); }
  }
  throw new Error("Full audio not available now. YouTube blocked Render IP.\n[" + errors.join(" | ") + "]\nTry again in 1 min or try another song name.");
}

async function getThumbnail(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, maxContentLength: 5 * 1024 * 1024, headers: HEADERS });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

module.exports = {
  name: "play",
  aliases: ["music"],
  desc: "Search and download FULL audio - No Preview",
  category: "Download",
  execute: async (a, b, c) => {
    let sock, m, args, ctx;
    if (a && a.sock) { sock = a.sock; m = a.m; args = a.args || []; ctx = a; }
    else { sock = a; m = b; args = Array.isArray(c?.args) ? c.args : Array.isArray(c) ? c : []; ctx = c || {}; }
    const chatId = ctx?.from || m?.key?.remoteJid || m?.chat || m?.from;
    if (!sock || !chatId) return;
    const quoted = m?.key ? { quoted: m } : {};
    const prefix = ctx?.prefix || ".";
    const reply = async text => {
      if (typeof ctx?.reply === "function") return ctx.reply(text);
      if (typeof m?.reply === "function") return m.reply(text);
      return sock.sendMessage(chatId, { text }, quoted);
    };
    const query = args.join(" ").trim();
    if (!query) return reply(`ᴜsᴀɢᴇ: ${prefix}play song name`);

    try {
      await sock.sendMessage(chatId, { react: { text: "🎵", key: m.key } }).catch(() => {});
      await reply("🔎 Searching for your music... Audius → Saavn → YouTube");
      // Search YouTube for info only, but download from Audius/Saavn first
      const video = await ytSearch(query);

      // Download first - so we fit use Audius/Saavn title if YouTube search fail
      await reply("⏳ Downloading FULL audio... Audius → Saavn → Piped → Invidious → yt-dlp");
      const audio = await downloadAudio(video, query);

      const finalTitle = audio.title || video?.title || query;
      const finalArtist = audio.artist || video?.author || "UNKNOWN";
      const finalDuration = audio.durationSec ? duration(audio.durationSec) : (video?.duration || "UNKNOWN");
      const finalViews = video?.views ? video.views.toLocaleString() : "N/A";
      const finalUrl = video?.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
      const title = safeTitle(finalTitle);

      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n` +
        `*║╭───────────────◆*\n` +
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ*\n` +
        `*║╰───────────────◆*\n` +
        `*╚════════════════❒*\n` +
        `*╔══════════════════❒*\n` +
        `*┣◆ ᴛɪᴛʟᴇ:* ${finalTitle}\n` +
        `*┣◆ ᴀʀᴛɪsᴛ:* ${finalArtist}\n` +
        `*┣◆ ᴄʜᴀɴɴᴇʟ:* ${finalArtist}\n` +
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${finalDuration}\n` +
        `*┣◆ ᴠɪᴇᴡs:* ${finalViews}\n` +
        `*┣◆ ʟɪɴᴋ:* ${finalUrl}\n` +
        `*┣◆ sᴏᴜʀᴄᴇ:* ${audio.source}\n` +
        `*┣◆ ᴅᴀᴛᴇ:* ${new Date().toLocaleDateString()}\n` +
        `*╚══════════════════❒*\n` +
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless tech*`;

      const thumbnail = await getThumbnail(audio.thumbnail || video?.thumbnail);
      if (thumbnail) await sock.sendMessage(chatId, { image: thumbnail, caption }, quoted);
      else await sock.sendMessage(chatId, { text: caption }, quoted);

      await sock.sendMessage(chatId, { audio: audio.buffer, mimetype: audio.mimetype, fileName: `${title}.${audio.extension}`, ptt: false }, quoted);
      await sock.sendMessage(chatId, { react: { text: "✅", key: m.key } }).catch(() => {});
      await reply(`✅ Full audio sent via *${audio.source}*`);
      console.log("[FACELESS PLAY] Done:", title, "via", audio.source);
    } catch (error) {
      console.error("[FACELESS PLAY ERROR]", error?.stack || error);
      return reply(`❌ ᴘʟᴀʏ ᴇʀʀᴏʀ\n${String(error?.message || "Unknown").slice(0, 350)}`);
    }
  }
};
