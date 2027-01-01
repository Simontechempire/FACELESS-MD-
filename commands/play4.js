"use strict";
// Commands/play4.js - FACELESS X MD - PLAY4 - 100% METHOD
// .play4 Asake - Why Love
// METHOD: 3 Search APIs (YouTube -> Saavn -> iTunes) + 4 Play Links (YT + Spotify + Audiomack + Boomplay)
// NO download, NO yt-dlp, NO Piped, NO API key. If 1 API fail, next go work.

const axios = require("axios");
const yts = require("yt-search");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const HEADERS = { "User-Agent": UA };
const enc = (s) => encodeURIComponent(s);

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
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, maxContentLength: 5 * 1024 * 1024, headers: HEADERS });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

// ===== SOURCE 1: YouTube Search =====
async function searchYouTube(query) {
  const res = await yts(query);
  const v = res.videos?.[0];
  if (!v) throw new Error("No YouTube result");
  return {
    title: v.title || query,
    artist: v.author?.name || "Unknown",
    duration: v.duration?.timestamp || duration(v.duration?.seconds),
    views: v.views ? Number(v.views).toLocaleString() : "N/A",
    thumbnail: v.thumbnail || null,
    youtube: v.url || `https://www.youtube.com/results?search_query=${enc(query)}`,
    source: "YouTube"
  };
}

// ===== SOURCE 2: JioSaavn - Free, no key, never 404 =====
async function searchSaavn(query) {
  const r = await axios.get(`https://saavn.dev/api/search/songs?query=${enc(query)}`, { timeout: 15000, headers: HEADERS });
  const song = r.data?.data?.results?.[0] || r.data?.data?.[0];
  if (!song) throw new Error("No Saavn result");
  const title = song.name || song.title || query;
  const artist = song.artists?.primary?.map(a => a.name).join(", ") || song.primaryArtists || "Unknown";
  const img = song.image?.[2]?.url || song.image?.[1]?.url || song.image?.[0]?.url || null;
  return {
    title, artist,
    duration: duration(song.duration),
    views: "N/A",
    thumbnail: img,
    youtube: `https://www.youtube.com/results?search_query=${enc(title + " " + artist)}`,
    source: "Saavn"
  };
}

// ===== SOURCE 3: iTunes / Apple - Free, no key, Apple server never die =====
async function searchItunes(query) {
  const r = await axios.get(`https://itunes.apple.com/search`, {
    params: { term: query, media: "music", entity: "song", limit: 1 },
    timeout: 15000, headers: HEADERS
  });
  const song = r.data?.results?.[0];
  if (!song) throw new Error("No iTunes result");
  return {
    title: song.trackName || query,
    artist: song.artistName || "Unknown",
    duration: duration(song.trackTimeMillis ? song.trackTimeMillis / 1000 : 0),
    views: "N/A",
    thumbnail: song.artworkUrl100?.replace("100x100", "600x600") || null,
    youtube: `https://www.youtube.com/results?search_query=${enc(song.trackName + " " + song.artistName)}`,
    source: "iTunes"
  };
}

// Try all 3, first wey work na im we go use
async function searchAll(query) {
  const methods = [searchYouTube, searchSaavn, searchItunes];
  const errors = [];
  for (const fn of methods) {
    try {
      const res = await fn(query);
      if (res?.title) return res;
    } catch (e) {
      console.log(`[PLAY4 ${fn.name} FAIL]`, e.message.slice(0, 80));
      errors.push(fn.name + ": " + e.message.slice(0, 60));
      continue;
    }
  }
  throw new Error("All search APIs failed: " + errors.join(" | "));
}

module.exports = {
  name: "play4",
  aliases: ["music4", "song4", "playmusic4"],
  desc: "Search music 4 - 3 APIs + 4 Play Links - 100% method",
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
    if (!query) return reply(`ᴜsᴀɢᴇ: ${prefix}play4 song name`);

    try {
      await sock.sendMessage(chatId, { react: { text: "🎵", key: m.key } }).catch(() => {});
      await reply("🔎 Searching for your music... (YouTube → Saavn → iTunes)");

      const song = await searchAll(query);

      // 4 Play Links - if one no open, another go open. That's why e be 100%.
      const ytLink = song.youtube;
      const spotifyLink = `https://open.spotify.com/search/${enc(song.title + " " + song.artist)}`;
      const audiomackLink = `https://audiomack.com/search?q=${enc(song.title + " " + song.artist)}`;
      const boomplayLink = `https://www.boomplay.com/search/${enc(song.title + " " + song.artist)}`;

      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n` +
        `*║╭───────────────◆*\n` +
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ 4*\n` +
        `*║╰───────────────◆*\n` +
        `*╚════════════════❒*\n` +
        `*╔══════════════════❒*\n` +
        `*┣◆ ᴛɪᴛʟᴇ:* ${song.title}\n` +
        `*┣◆ ᴀʀᴛɪsᴛ:* ${song.artist}\n` +
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${song.duration}\n` +
        `*┣◆ ᴠɪᴇᴡs:* ${song.views}\n` +
        `*┣◆ sᴏᴜʀᴄᴇ:* ${song.source}\n` +
        `*┣◆ ʙᴏᴛ ɴᴀᴍᴇ:* 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐗 𝐌𝐃\n` +
        `*┣◆ ᴅᴀᴛᴇ:* ${new Date().toLocaleDateString()}\n` +
        `*╚══════════════════❒*\n\n` +
        `▶️ *Play Full Song - Tap any link:*\n\n` +
        `🎬 YouTube:\n${ytLink}\n\n` +
        `🟢 Spotify:\n${spotifyLink}\n\n` +
        `🟠 Audiomack:\n${audiomackLink}\n\n` +
        `🔵 Boomplay:\n${boomplayLink}\n\n` +
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless*`;

      const thumbnail = await getThumb(song.thumbnail);
      if (thumbnail) await sock.sendMessage(chatId, { image: thumbnail, caption }, quoted);
      else await sock.sendMessage(chatId, { text: caption }, quoted);

      await sock.sendMessage(chatId, { react: { text: "✅", key: m.key } }).catch(() => {});
    } catch (error) {
      console.error("[FACELESS PLAY4 ERROR]", error?.stack || error);
      // Last fallback: Even if all 3 search APIs fail, still send search links - user fit still play am
      const fallback =
        `🎵 *${query}*\n\n` +
        `Search failed, but you fit still play am here:\n\n` +
        `🎬 YouTube:\nhttps://www.youtube.com/results?search_query=${enc(query)}\n\n` +
        `🟢 Spotify:\nhttps://open.spotify.com/search/${enc(query)}\n\n` +
        `🟠 Audiomack:\nhttps://audiomack.com/search?q=${enc(query)}`;
      return reply(fallback);
    }
  }
};
