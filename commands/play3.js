"use strict";
// Commands/play3.js - FACELESS X MD - PLAY3 MUSIC - STABLE, NO DOWNLOAD
// .play3 Asake - Why Love
// Sends: Details + Thumbnail + Official YouTube Link (plays full song)
// FIX: Old Piped / SoundCloud / yt-dlp don die on Render.

const axios = require("axios");
const yts = require("yt-search");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const HEADERS = { "User-Agent": UA };

function duration(s) {
  if (!Number.isFinite(Number(s))) return "UNKNOWN";
  const n = Math.floor(Number(s));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const sec = n % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}

async function ytSearch(query) {
  const res = await yts(query);
  const v = res.videos?.[0];
  if (!v) return null;
  return {
    id: v.videoId,
    title: v.title || "Unknown title",
    url: v.url || `https://www.youtube.com/watch?v=${v.videoId}`,
    author: v.author?.name || "Unknown",
    duration: v.duration?.timestamp || duration(v.duration?.seconds),
    views: Number(v.views || 0),
    thumbnail: v.thumbnail || null
  };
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
  name: "play3",
  aliases: ["music3", "song3", "playmusic3"],
  desc: "Search music 3 - Details + Official Link",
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
    if (!query) return reply(`ᴜsᴀɢᴇ: ${prefix}play3 song name`);

    try {
      await sock.sendMessage(chatId, { react: { text: "🎵", key: m.key } }).catch(() => {});
      await reply("🔎 Searching for your music...");
      const video = await ytSearch(query);
      if (!video) return reply("❌ No matching video was found.");

      const artist = video.author || "UNKNOWN";
      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n` +
        `*║╭───────────────◆*\n` +
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ 3*\n` +
        `*║╰───────────────◆*\n` +
        `*╚════════════════❒*\n` +
        `*╔══════════════════❒*\n` +
        `*┣◆ ᴛɪᴛʟᴇ:* ${video.title}\n` +
        `*┣◆ ᴀʀᴛɪsᴛ:* ${artist}\n` +
        `*┣◆ ᴄʜᴀɴɴᴇʟ:* ${artist}\n` +
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${video.duration}\n` +
        `*┣◆ ᴠɪᴇᴡs:* ${video.views.toLocaleString()}\n` +
        `*┣◆ ʙᴏᴛ ɴᴀᴍᴇ:* 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐗 𝐌𝐃\n` +
        `*┣◆ ᴅᴀᴛᴇ:* ${new Date().toLocaleDateString()}\n` +
        `*╚══════════════════❒*\n\n` +
        `▶️ *Play Full Song:*\n${video.url}\n\n` +
        `Tap link to play - no download needed.\n` +
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless*`;

      const thumbnail = await getThumbnail(video.thumbnail);
      if (thumbnail) await sock.sendMessage(chatId, { image: thumbnail, caption }, quoted);
      else await sock.sendMessage(chatId, { text: caption }, quoted);

      await sock.sendMessage(chatId, { react: { text: "✅", key: m.key } }).catch(() => {});
    } catch (error) {
      console.error("[FACELESS PLAY3 ERROR]", error?.stack || error);
      return reply(`❌ ᴘʟᴀʏ3 ᴇʀʀᴏʀ\n${String(error?.message || "Unknown").slice(0, 350)}`);
    }
  }
};
