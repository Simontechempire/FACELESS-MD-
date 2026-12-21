"use strict";
// Commands/search.js - FACELESS X MD
// .search <anything> - Search YouTube + show full details
// .search video <name> / .search song <name> / .search anime <name>
// No yt-dlp for search - uses yt-search so no "Sign in to confirm you're not a bot"

const yts = require("yt-search");
const axios = require("axios");

function duration(s) {
  if (!Number.isFinite(Number(s))) return "UNKNOWN";
  const n = Math.floor(Number(s));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const sec = n % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
}
function views(n) { return Number(n || 0).toLocaleString(); }

async function getThumb(url) {
  if (!url) return null;
  try {
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } });
    if (!r.headers["content-type"]?.startsWith("image/")) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

module.exports = {
  name: "search",
  aliases: ["find", "ytsearch", "yts", "google"],
  desc: "Search YouTube / videos / songs / anime",
  category: "Search",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply || m?.reply; }
    if (!sock || !m || !from) return;
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sub = String(args[0] || "").toLowerCase();
    const hasSub = ["video", "song", "music", "anime", "shorts"].includes(sub);
    const query = hasSub ? args.slice(1).join(" ").trim() : args.join(" ").trim();

    if (!query) {
      return reply(
        `🔎 *SEARCH*\n\n` +
        `Usage:\n` +
        `.search <anything>\n` +
        `.search video cat funny\n` +
        `.search song Asake\n` +
        `.search anime Naruto\n` +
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
      if (sub === "shorts") searchQuery = `${query} shorts`;

      const res = await yts(searchQuery);
      const videos = (res.videos || []).slice(0, 5);
      if (!videos.length) return reply(`❌ No result found for *${query}*`);

      // Send TOP 1 with full details + thumbnail
      const v = videos[0];
      const caption =
        `🎬 *SEARCH RESULT*\n\n` +
        `📌 Title: *${v.title}*\n` +
        `👤 Channel: *${v.author?.name || "Unknown"}*\n` +
        `⏱️ Duration: *${duration(v.duration?.seconds || v.duration)}*\n` +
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
