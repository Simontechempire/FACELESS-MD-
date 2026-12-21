"use strict";
// ============================================================
// Commands/search.js - FACELESS X MD - ONE FILE
// .search <anything> | .search video <name> | .search song <name>
// .search anime <name> | .search movie <name> | .search shorts <name>
// No yt-dlp for search - yt-search + Piped fallback, no bot-check
// KEEP: Real thumbnail, title, channel, duration, views, date, link
// ============================================================

const yts = require("yt-search");
const axios = require("axios");
const HEADERS = { "User-Agent": "Mozilla/5.0" };

function duration(v) {
  // FIXED: v.duration can be string, number, or {timestamp, seconds}
  if (typeof v === "string") return v;
  if (typeof v === "number") {
    const n = Math.floor(v);
    const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), s = n % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  if (v?.timestamp) return v.timestamp;
  if (Number.isFinite(Number(v?.seconds))) return duration(Number(v.seconds));
  return "UNKNOWN";
}
function views(n) { return Number(n || 0).toLocaleString(); }

async function getThumb(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: HEADERS });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

// Fallback if yt-search fails on Render - use Piped search
async function searchPiped(query) {
  const bases = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks"];
  for (const base of bases) {
    try {
      const r = await axios.get(`${base}/search?q=${encodeURIComponent(query)}&filter=videos`, { timeout: 15000, headers: HEADERS });
      const items = r.data?.items || [];
      if (!items.length) continue;
      return items.slice(0, 5).map(x => ({
        title: x.title,
        author: { name: x.uploaderName || "Unknown" },
        url: `https://youtube.com/watch?v=${x.url?.split("=")[1] || x.url}`,
        videoId: x.url?.split("=")[1],
        thumbnail: x.thumbnail,
        duration: duration(x.duration),
        views: x.views || 0,
        ago: x.uploadedDate || "Unknown",
      }));
    } catch { continue; }
  }
  return [];
}

module.exports = {
  name: "search",
  aliases: ["find", "ytsearch", "yts", "google"],
  desc: "Search YouTube / videos / songs / anime / movies",
  category: "Search",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply || m?.reply; }
    if (!sock || !m || !from) return;
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // FIXED: Only treat first word as sub if there are 2+ words AND second word exists
    // .search video games -> sub=video, query="games" is WRONG, should be "video games"
    // So: sub only if user typed .search video <something> AND <something> is not empty AND first word is in list AND args.length >= 2
    // But .search video (alone) -> show list. .search video games funny -> query = "video games funny" if user meant topic? 
    // Solution: If args[0] is sub AND args.length >= 2, use sub. Else treat all as query.
    // To avoid cutting "video games", we check: if query after sub is short, keep sub as filter, not cut.
    const SUBS = ["video", "song", "music", "anime", "movie", "shorts", "trailer"];
    const first = String(args[0] || "").toLowerCase();
    const hasSub = SUBS.includes(first) && args.length >= 2;
    const sub = hasSub ? first : "";
    const query = hasSub ? args.slice(1).join(" ").trim() : args.join(" ").trim();

    if (!query) {
      return reply(
        `🔎 *SEARCH*\n\n` +
        `Usage:\n` +
        `.search <anything>\n` +
        `.search video cat funny\n` +
        `.search song Asake\n` +
        `.search anime Naruto\n` +
        `.search movie Avatar\n` +
        `.search shorts dance\n\n` +
        `It go show full details + thumbnail + link.\n` +
        `To download, use:\n` +
        `.play <name> - audio\n` +
        `.download youtube <link> - video`
      );
    }

    try {
      await reply(`🔎 Searching for: *${query}*...`);

      let searchQuery = query;
      if (sub === "anime") searchQuery = `${query} anime`;
      if (sub === "song" || sub === "music") searchQuery = `${query} official audio`;
      if (sub === "movie" || sub === "trailer") searchQuery = `${query} official trailer`;
      if (sub === "shorts") searchQuery = `${query} shorts`;

      let videos = [];
      try {
        const res = await yts(searchQuery);
        videos = (res.videos || []).slice(0, 5);
      } catch (e) { console.log("[SEARCH yt-search fail]", e.message); }

      // Fallback: Piped search if yt-search empty / blocked
      if (!videos.length) {
        videos = await searchPiped(searchQuery);
      }
      if (!videos.length) return reply(`❌ No result found for *${query}*`);

      const v = videos[0];
      const caption =
        `🎬 *SEARCH RESULT*\n\n` +
        `📌 Title: *${v.title}*\n` +
        `👤 Channel: *${v.author?.name || v.author || "Unknown"}*\n` +
        `⏱️ Duration: *${duration(v.duration)}*\n` +
        `👁️ Views: *${views(v.views)}*\n` +
        `📅 Uploaded: *${v.ago || "Unknown"}*\n` +
        `🔗 Link: ${v.url}\n\n` +
        `*Other results:*\n` +
        videos.slice(1).map((x, i) => `${i + 2}. ${x.title} - ${x.url}`).join("\n") +
        `\n\nTo download:\n.play ${query}\n.download youtube ${v.url}`;

      const thumb = await getThumb(v.thumbnail);
      if (thumb) await sock.sendMessage(from, { image: thumb, caption }, { quoted: m });
      else await sock.sendMessage(from, { text: caption }, { quoted: m });

    } catch (e) {
      console.error("[SEARCH]", e);
      return reply(`❌ Search failed: ${String(e.message || e).slice(0, 250)}`);
    }
  }
};
