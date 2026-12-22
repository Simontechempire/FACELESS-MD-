"use strict";
// Commands/download/ringtone.js - .ringtone iphone - REAL RINGTONE ONLY
// DELETED MyInstants - na sound-effect site, e dey send 2-sec beep as fake ringtone
// NEW: MobCup (real ringtone site) -> Zedge -> YouTube (title must match)
// REJECT: file <80KB, title no contain query, beep/preview

const axios = require("axios");
const yts = require("yt-search");

const HEADERS = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" };
const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz"];

function clean(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
function titleMatches(title, query) {
  // Title must contain at least 1 main word from query, else na fake/wrong sound
  const qWords = clean(query).split(" ").filter(w => w.length > 2);
  const t = clean(title);
  if (!qWords.length) return true;
  return qWords.some(w => t.includes(w));
}

async function downloadBuffer(url, minSize = 80000) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 20 * 1024 * 1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < minSize) throw new Error(`File too small ${buf.length} bytes - beep/preview rejected`);
  // Must be MP3: ID3 or FF FB
  const isMp3 = buf.slice(0, 3).toString() === "ID3" || (buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0);
  const isM4a = buf.slice(4, 8).toString() === "ftyp";
  if (!isMp3 && !isM4a) throw new Error("Not real audio file");
  return buf;
}

// ===== 1. MOBCUP - REAL RINGTONE SITE =====
async function searchMobCup(query) {
  // https://mobcup.net/search/iphone-ringtones
  const slug = clean(query).replace(/ /g, "-") + "-ringtones";
  const urls = [
    `https://mobcup.net/search/${encodeURIComponent(slug)}`,
    `https://mobcup.net/browse/ringtones/${encodeURIComponent(slug)}`,
  ];
  for (const pageUrl of urls) {
    try {
      const r = await axios.get(pageUrl, { timeout: 20000, headers: HEADERS });
      const html = String(r.data || "");
      // MobCup mp3: https://.../ringtones/...mp3 or /download/...
      const mp3s = [...html.matchAll(/https:\/\/[^"'\s]+\.mp3/gi)].map(m => m[0]);
      // Titles near mp3: data-title="..." or <h3>
      const titles = [...html.matchAll(/data-title="([^"]+)"/g)].map(m => m[1]);
      const unique = [...new Set(mp3s)];
      for (let i = 0; i < unique.length; i++) {
        const title = titles[i] || query;
        if (!titleMatches(title, query) && unique.length > 1) continue; // skip wrong title
        try {
          const buf = await downloadBuffer(unique[i]);
          return { buffer: buf, title, source: "MobCup" };
        } catch {}
      }
    } catch (e) { console.log("[RINGTONE MobCup fail]", e.message.slice(0, 60)); }
  }
  throw new Error("MobCup no real ringtone");
}

// ===== 2. ZEDGE - REAL RINGTONE SITE =====
async function searchZedge(query) {
  try {
    // Zedge search page scrape - mp3 links
    const r = await axios.get(`https://www.zedge.net/wallpapers-and-ringtones/search/${encodeURIComponent(query)}`, { timeout: 20000, headers: HEADERS });
    const html = String(r.data || "");
    const mp3s = [...html.matchAll(/https:\/\/[^"'\s]+\.mp3/gi)].map(m => m[0]);
    const unique = [...new Set(mp3s)];
    for (const u of unique.slice(0, 5)) {
      try {
        const buf = await downloadBuffer(u);
        return { buffer: buf, title: query, source: "Zedge" };
      } catch {}
    }
  } catch (e) { console.log("[RINGTONE Zedge fail]", e.message.slice(0, 60)); }
  throw new Error("Zedge no real ringtone");
}

// ===== 3. YOUTUBE - title must match, size must be real =====
async function downloadViaYouTube(query) {
  const res = await yts(`${query} ringtone`);
  const videos = (res.videos || []).filter(v => titleMatches(v.title, query)).slice(0, 3);
  if (!videos.length) throw new Error("YouTube no matching ringtone title");
  for (const v of videos) {
    for (const base of PIPED) {
      try {
        const r = await axios.get(`${base}/streams/${v.videoId}`, { timeout: 15000, headers: HEADERS });
        const streams = r.data?.audioStreams || [];
        if (!streams.length) continue;
        streams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
        const dl = await axios.get(streams[0].url, { responseType: "arraybuffer", timeout: 60000, headers: HEADERS, maxContentLength: 20 * 1024 * 1024 });
        const buf = Buffer.from(dl.data);
        if (buf.length < 80000) continue; // preview/beep reject
        return { buffer: buf, title: v.title, source: "YouTube" };
      } catch {}
    }
  }
  throw new Error("Piped failed");
}

module.exports = {
  name: "ringtone",
  aliases: ["ring", "ringtonedownload", "tone"],
  desc: "Download REAL ringtone - MobCup/Zedge, no fake beep",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const query = args.join(" ").trim();
    if (!query) {
      return reply(
        `🔔 *RINGTONE - REAL ONLY*\n\n` +
        `Usage:\n` +
        `.ringtone iphone\n` +
        `.ringtone samsung\n` +
        `.ringtone nokia tune\n` +
        `.ringtone iphone 14\n` +
        `.ringtone alarm loud\n\n` +
        `Bot go send REAL full ringtone mp3, no 2-sec beep.`
      );
    }

    try {
      await reply(`⏳ Downloading REAL *${query}* ringtone...\nChecking title + size, fake go reject...`);

      let result = null;
      const errors = [];

      try { result = await searchMobCup(query); console.log("[RINGTONE] MobCup OK", result.title); }
      catch (e) { errors.push("MobCup: " + e.message.slice(0, 60)); }

      if (!result) {
        try { result = await searchZedge(query); }
        catch (e) { errors.push("Zedge: " + e.message.slice(0, 60)); }
      }

      if (!result) {
        await reply(`⚠️ MobCup/Zedge no see real one, trying YouTube...`);
        try { result = await downloadViaYouTube(query); }
        catch (e) { errors.push("YouTube: " + e.message.slice(0, 60)); }
      }

      if (!result) throw new Error(errors.join(" | "));
      if (result.buffer.length < 80000) throw new Error("Downloaded file too small - fake rejected");

      const safeTitle = String(result.title || query).replace(/[<>:"/\\|?*\x00-\x1F]/g, "").trim().slice(0, 80) || query;

      // Send ONCE as document - so user fit set as ringtone direct. No double send confusion.
      await sock.sendMessage(from, {
        document: result.buffer,
        mimetype: "audio/mpeg",
        fileName: `${safeTitle}.mp3`,
        caption:
          `✅ *RINGTONE - REAL*\n\n` +
          `🔔 Name: ${safeTitle}\n` +
          `📦 Size: ${(result.buffer.length / 1024).toFixed(0)} KB\n` +
          `🌐 Via: ${result.source}\n\n` +
          `How to set:\n` +
          `Android: Download file > Settings > Sound > Ringtone > Pick this file\n` +
          `iPhone: Use GarageBand to set as ringtone\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[RINGTONE ERROR]", e);
      return reply(
        `❌ No real ringtone found for *${query}*.\n\n` +
        `${String(e.message || "").slice(0, 200)}\n\n` +
        `Fake/beep files dey reject now, e no go send wrong sound again.\n\n` +
        `Try:\n` +
        `.ringtone iphone\n` +
        `.ringtone samsung galaxy\n` +
        `.ringtone nokia tune`
      );
    }
  }
};
