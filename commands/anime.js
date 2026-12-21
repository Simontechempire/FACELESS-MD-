"use strict";
// Commands/animevideo.js - FACELESS X MD
// .animevideo <name> / .animevideo random / .animevideo list
// FIXED: yt-dlp android client + ytdl-core + Cobalt fallback (no "Sign in to confirm you're not a bot")

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");
const ytdl = require("@distube/ytdl-core");

const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";

async function downloadWithYtdlp(url, isAudio = false) {
  const ext = isAudio ? "m4a" : "mp4";
  const tmp = path.join(os.tmpdir(), `faceless_anime_${Date.now()}.${ext}`);
  // FIXED: android client bypasses YouTube bot check on Render
  await ytdlp(url, {
    output: tmp,
    format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
    noPlaylist: true,
    quiet: true,
    noWarnings: true,
    noCheckCertificates: true,
    extractorArgs: "youtube:player_client=android,ios,web",
    userAgent: UA,
    addHeader: ["Accept-Language:en-US,en;q=0.9"],
  });
  if (!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try { fs.unlinkSync(tmp); } catch {}
  if (!buf.length) throw new Error("Empty file");
  return buf;
}

async function downloadWithYtdlCore(url) {
  const info = await ytdl.getInfo(url, { requestOptions: { headers: { "User-Agent": UA } } });
  const format = ytdl.chooseFormat(info.formats, { quality: "lowestvideo", filter: "videoandaudio" });
  if (!format?.url) throw new Error("No format from ytdl-core");
  const r = await axios.get(format.url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 64 * 1024 * 1024, headers: { "User-Agent": UA } });
  return Buffer.from(r.data);
}

async function downloadWithCobalt(url) {
  const r = await axios.post("https://api.cobalt.tools/api/json",
    { url, vCodec: "h264", vQuality: "720", filenamePattern: "basic" },
    { timeout: 30000, headers: { "Content-Type": "application/json", "Accept": "application/json", "User-Agent": UA } }
  );
  const dl = r.data?.url;
  if (!dl) throw new Error("Cobalt returned no url - " + (r.data?.text || "unknown"));
  const file = await axios.get(dl, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 64 * 1024 * 1024, headers: { "User-Agent": UA } });
  return Buffer.from(file.data);
}

async function downloadVideoSmart(url) {
  const errors = [];
  try { return await downloadWithYtdlp(url, false); } catch (e) { errors.push("yt-dlp: " + e.message); console.log("[ANIMEVIDEO] yt-dlp failed:", e.message); }
  try { return await downloadWithYtdlCore(url); } catch (e) { errors.push("ytdl-core: " + e.message); console.log("[ANIMEVIDEO] ytdl-core failed:", e.message); }
  try { return await downloadWithCobalt(url); } catch (e) { errors.push("cobalt: " + e.message); console.log("[ANIMEVIDEO] cobalt failed:", e.message); }
  throw new Error("All download methods failed. YouTube blocked Render IP. Try again later.\n" + errors.join(" | ").slice(0, 300));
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
  desc: "Download anime videos - with fallback, no bot check",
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

      // Send full details first - like you asked for download.js
      const details =
        `🎬 *ANIME VIDEO FOUND*\n\n` +
        `🎞️ Title: *${found.title}*\n` +
        `👤 Channel: *${found.author}*\n` +
        `⏱️ Duration: *${found.duration}*\n` +
        `👀 Views: *${found.views}*\n` +
        `📅 Posted: ${found.ago || "Unknown"}\n` +
        `🔗 Link: ${found.url}\n\n` +
        `⏳ Downloading video...`;

      // Thumbnail + details
      try {
        if (found.thumbnail) {
          const thumb = await axios.get(found.thumbnail, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": UA } });
          await sock.sendMessage(from, { image: Buffer.from(thumb.data), caption: details }, { quoted: m });
        } else {
          await reply(details);
        }
      } catch { await reply(details); }

      const buf = await downloadVideoSmart(found.url);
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
