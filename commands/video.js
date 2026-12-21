"use strict";
// Commands/video.js - FACELESS X MD - FIXED v2
// FIXED: YouTube "Sign in to confirm you're not a bot"
// 1. yt-dlp with android client (bypass bot check)
// 2. ytdl-core fallback
// 3. Cobalt API fallback
// Sends full details: title, channel, duration, views, thumbnail + video

const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");
const ytdl = require("@distube/ytdl-core");

const UA = "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36";

// yt-dlp with android client - bypasses "Sign in to confirm you're not a bot"
const YTDLP_OPTS = {
  noPlaylist: true,
  quiet: true,
  noWarnings: true,
  noCheckCertificates: true,
  extractorArgs: "youtube:player_client=android,ios,web",
  userAgent: UA,
  addHeader: ["Accept-Language:en-US,en;q=0.9"],
};

async function downloadWithYtdlp(url, isAudio = false) {
  const tmp = path.join(os.tmpdir(), `faceless_video_${Date.now()}.${isAudio ? "m4a" : "mp4"}`);
  await ytdlp(url, {
    ...YTDLP_OPTS,
    output: tmp,
    format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "mp4[height<=720]/best[height<=720]/best",
  });
  if (!fs.existsSync(tmp)) throw new Error("yt-dlp returned no file");
  const buf = fs.readFileSync(tmp);
  try { fs.unlinkSync(tmp); } catch {}
  if (!buf || buf.length < 1000) throw new Error("Empty download from yt-dlp");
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
  const r = await axios.post("https://api.cobalt.tools/api/json", { url, downloadMode: "video", videoQuality: "720" }, { timeout: 60000, headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": UA } });
  const dlUrl = r.data?.url;
  if (!dlUrl) throw new Error("Cobalt returned no URL");
  const f = await axios.get(dlUrl, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 64 * 1024 * 1024, headers: { "User-Agent": UA } });
  return Buffer.from(f.data);
}

async function downloadVideoSmart(url) {
  const errors = [];
  // 1. yt-dlp android
  try { return await downloadWithYtdlp(url, false); } catch (e) { errors.push("yt-dlp: " + e.message.slice(0, 100)); console.log("[VIDEO] yt-dlp failed:", e.message); }
  // 2. ytdl-core
  try { return await downloadWithYtdlCore(url); } catch (e) { errors.push("ytdl-core: " + e.message.slice(0, 100)); console.log("[VIDEO] ytdl-core failed:", e.message); }
  // 3. Cobalt
  try { return await downloadWithCobalt(url); } catch (e) { errors.push("Cobalt: " + e.message.slice(0, 100)); console.log("[VIDEO] Cobalt failed:", e.message); }
  throw new Error("All download methods failed. YouTube blocked this IP. Try again in 5 mins. " + errors.join(" | ").slice(0, 200));
}

async function searchVideo(query) {
  const res = await yts(`${query} video`);
  const v = res.videos?.[0];
  if (!v) throw new Error("Not found on YouTube");
  return {
    title: v.title || query,
    author: v.author?.name || "Unknown",
    url: v.url,
    videoId: v.videoId,
    thumbnail: v.thumbnail,
    duration: v.duration?.timestamp || v.duration?.seconds ? String(v.duration.timestamp || v.duration.seconds) : "Unknown",
    views: v.views ? Number(v.views).toLocaleString() : "Unknown",
    ago: v.ago || "",
  };
}

async function getThumbnail(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, maxContentLength: 5 * 1024 * 1024, headers: { "User-Agent": UA } });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

module.exports = {
  name: "video",
  aliases: ["vid", "videos", "vids"],
  desc: "Videos - 30 categories - FIXED",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const sub = (args[0] || "list").toLowerCase();
    const text = args.slice(1).join(" ");
    const list = `🎬 *VIDEO - 30*\n\n1. .video funny\n2. .video cat\n3. .video dog\n4. .video anime\n5. .video nature\n6. .video space\n7. .video ocean\n8. .video city\n9. .video football\n10. .video dance\n11. .video music\n12. .video motivation\n13. .video love\n14. .video sad\n15. .video happy\n16. .video car\n17. .video bike\n18. .video food\n19. .video gaming\n20. .video tech\n21. .video science\n22. .video animal\n23. .video baby\n24. .video wedding\n25. .video travel\n26. .video workout\n27. .video cooking\n28. .video magic\n29. .video search <name>\n30. .video random`;
    if (sub === "list" || sub === "help") return reply(list);

    try {
      const CATS = ["funny", "cat", "dog", "anime", "nature", "space", "ocean", "city", "football", "dance", "music", "motivation", "love", "sad", "happy", "car", "bike", "food", "gaming", "tech", "science", "animal", "baby", "wedding", "travel", "workout", "cooking", "magic"];
      let query = "";
      if (sub === "search") {
        if (!text) return reply("Usage: .video search cat funny");
        query = text;
      } else if (sub === "random") {
        query = CATS[Math.floor(Math.random() * CATS.length)];
        await reply(`🎲 Random pick: *${query}*`);
      } else if (CATS.includes(sub)) {
        query = sub;
      } else {
        return reply(`❌ Unknown video.\n${list}`);
      }

      await reply(`⏳ Searching video for "${query}"...`);
      const found = await searchVideo(query);

      // FIXED: Send full details first, like you wanted
      const details =
        `🎬 *VIDEO FOUND*\n\n` +
        `📌 Title: *${found.title}*\n` +
        `👤 Channel: *${found.author}*\n` +
        `⏱️ Duration: *${found.duration}*\n` +
        `👁️ Views: *${found.views}*\n` +
        `${found.ago ? `📅 Posted: *${found.ago}*\n` : ""}` +
        `🔗 Link: ${found.url}\n\n` +
        `⏳ Downloading video...`;

      const thumb = await getThumbnail(found.thumbnail);
      if (thumb) await sock.sendMessage(from, { image: thumb, caption: details }, { quoted: m });
      else await reply(details);

      const buf = await downloadVideoSmart(found.url);
      if (buf.length > 64 * 1024 * 1024) throw new Error("File too big (>64MB WhatsApp limit), try shorter video");

      return await sock.sendMessage(from, { video: buf, caption: `🎬 *${found.title}*\n👤 ${found.author}\n⏱️ ${found.duration} | 👁️ ${found.views}\n© FACELESS X MD`, mimetype: "video/mp4" }, { quoted: m });
    } catch (e) {
      console.log("[VIDEO ERROR]", e.message);
      return reply(`❌ Video error: ${String(e.message || e).slice(0, 300)}\nTry again or use .download youtube <link>`);
    }
  }
};
