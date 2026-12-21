"use strict";
// Commands/animevideo.js - FACELESS X MD - FIXED v2
// Details: yt-search (real title, channel, thumbnail, duration, views)
// Download: Piped -> yt-dlp (last) - NO Cobalt, NO ytdl-core direct

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";
const HEADERS = { "User-Agent": UA };

// ===== PIPED - YOUTUBE MIRROR, BYPASS RENDER BLOCK =====
const PIPED = [
  "https://piped.video",
  "https://pipedapi.kavin.rocks",
  "https://pipedapi-libre.kavin.rocks",
  "https://pipedapi.adminforge.de",
  "https://pipedapi.leptons.xyz"
];

async function downloadPiped(videoId) {
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const streams = r.data?.videoStreams || [];
      if (!streams.length) continue;
      // Prefer 720p mp4, else 480p, else any mp4
      let s = streams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("720p"))
        || streams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("480p"))
        || streams.find(x => x.mimeType?.includes("mp4"))
        || streams[0];
      if (!s?.url) continue;
      console.log("[ANIMEVIDEO] Piped trying:", base, s.quality);
      const file = await axios.get(s.url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64 * 1024 * 1024, headers: HEADERS });
      const buf = Buffer.from(file.data);
      if (buf.length > 1000) return buf;
    } catch (e) { console.log("[ANIMEVIDEO] Piped fail:", base, e.message.slice(0,100)); continue; }
  }
  throw new Error("Piped failed on all instances");
}

async function downloadYtdlp(url) {
  const tmp = path.join(os.tmpdir(), `faceless_anime_${Date.now()}.mp4`);
  await ytdlp(url, {
    output: tmp,
    format: "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true,
    quiet: true,
    noWarnings: true,
    noCheckCertificates: true,
    extractorArgs: "youtube:player_client=android,web",
    userAgent: UA,
    retries: 1,
  });
  if (!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try { fs.unlinkSync(tmp); } catch {}
  if (!buf.length) throw new Error("Empty file");
  return buf;
}

async function downloadVideoSmart(found) {
  const errors = [];
  // 1. Piped first - bypass Render block
  try { console.log("[ANIMEVIDEO] Trying Piped..."); return await downloadPiped(found.videoId); }
  catch (e) { errors.push("Piped: " + e.message.slice(0,80)); }
  // 2. yt-dlp last
  try { console.log("[ANIMEVIDEO] Trying yt-dlp..."); return await downloadYtdlp(found.url); }
  catch (e) { errors.push("yt-dlp: " + e.message.slice(0,80)); }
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
  desc: "Download anime videos - Piped fixed, no bot check",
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

      // SAME DETAILS - REAL PFP / THUMBNAIL / DURATION / VIEWS / DATE
      const details =
        `🎬 *ANIME VIDEO FOUND*\n\n` +
        `🎞️ Title: *${found.title}*\n` +
        `👤 Channel: *${found.author}*\n` +
        `⏱️ Duration: *${found.duration}*\n` +
        `👀 Views: *${found.views}*\n` +
        `📅 Posted: ${found.ago || "Unknown"}\n` +
        `🔗 Link: ${found.url}\n\n` +
        `⏳ Downloading video...`;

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
