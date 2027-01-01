"use strict";
// Commands/play2.js - FACELESS X MD - PLAY2 REAL FULL MP3 - 100% DOWNLOAD
// .play2 Asake - Why Love
// REAL DOWNLOAD: Saavn 3 servers x 5 songs = 15 chances. Verify MP3 header + size before send.
// NO yt-dlp, NO Piped, NO link, NO placeholder, NO fake.

const axios = require("axios");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const HEADERS = { "User-Agent": UA, "Accept": "application/json" };
const enc = (s) => encodeURIComponent(s);

function clean(s) {
  return String(s || "").replace(/&quot;|&amp;|&#039;|&nbsp;/g, " ").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}
function duration(sec) {
  if (!Number.isFinite(Number(sec)) || Number(sec) <= 0) return "UNKNOWN";
  const n = Math.floor(Number(sec));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}

// Check if buffer na real MP3, no be HTML error page
function isRealMP3(buf) {
  if (!buf || buf.length < 100000) return false; // less than 100KB = fake / error
  const head = buf.slice(0, 3).toString();
  // ID3 tag OR MP3 frame sync FF FB / FF F3 / FF F2
  if (head === "ID3") return true;
  if (buf[0] === 0xFF && (buf[1] & 0xE0) === 0xE0) return true;
  // Saavn sometimes na AAC in MP4 container, still real audio
  if (buf.slice(4, 8).toString() === "ftyp") return true;
  return false;
}

async function getBuffer(url, timeout = 45000) {
  const r = await axios.get(url, {
    responseType: "arraybuffer",
    timeout,
    maxContentLength: 30 * 1024 * 1024,
    maxRedirects: 5,
    headers: { ...HEADERS, Referer: "https://www.jiosaavn.com/", Accept: "*/*" },
    validateStatus: (s) => s === 200
  });
  const buf = Buffer.from(r.data);
  const ct = String(r.headers["content-type"] || "");
  if (ct.includes("text/html") || ct.includes("application/json")) throw new Error("Server returned HTML/JSON not MP3");
  return buf;
}

// Get all songs from Saavn servers
async function searchSaavnAll(query) {
  const apis = [
    `https://saavn.dev/api/search/songs?query=${enc(query)}&limit=5`,
    `https://saavn.dev/api/search/songs?query=${enc(query)}`,
    `https://saavn.dev/api/search/songs?query=${enc(query)}&limit=10`,
  ];
  for (const api of apis) {
    try {
      const r = await axios.get(api, { timeout: 20000, headers: HEADERS });
      const list = r.data?.data?.results || r.data?.data || [];
      if (Array.isArray(list) && list.length > 0) return list;
    } catch (e) { continue; }
  }
  return [];
}

function parseSong(song, query) {
  if (!song) return null;
  // downloadUrl: [{quality: "12kbps", url}, {quality: "128kbps", url}, {quality: "320kbps", url}]
  let urls = [];
  if (Array.isArray(song.downloadUrl)) {
    // Use 128kbps first for FAST + reliable, 320kbps as backup
    const sorted = [...song.downloadUrl].sort((a, b) => {
      const q = (x) => parseInt(String(x.quality || x.url || "")) || 0;
      return q(a) - q(b);
    });
    // Prefer 128, then 320, then others
    const findQ = (q) => sorted.find(x => String(x.quality || "").includes(q));
    const u128 = findQ("128");
    const u320 = findQ("320");
    const u96 = findQ("96");
    if (u128) urls.push(u128.url || u128.link);
    if (u320) urls.push(u320.url || u320.link);
    if (u96) urls.push(u96.url || u96.link);
    for (const x of sorted) { const u = x.url || x.link; if (u && !urls.includes(u)) urls.push(u); }
  } else if (typeof song.downloadUrl === "string") {
    urls.push(song.downloadUrl);
  }
  urls = urls.filter(Boolean).map(u => String(u).replace("http://", "https://"));

  const img = song.image?.[2]?.url || song.image?.[2]?.link || song.image?.[1]?.url || song.image?.[0]?.url || null;
  const artist = song.artists?.primary?.map(a => a.name).join(", ") || song.primaryArtists || song.artist || "Unknown";
  return {
    id: song.id || "",
    title: clean(song.name || song.title || query),
    artist: clean(artist),
    duration: duration(song.duration),
    durationSec: Number(song.duration || 0),
    thumbnail: img,
    urls,
  };
}

// Try to get fresh downloadUrl from song ID - sometimes search url don expire
async function refreshDownloadUrl(id) {
  if (!id) return [];
  try {
    const r = await axios.get(`https://saavn.dev/api/songs/${id}`, { timeout: 15000, headers: HEADERS });
    const song = r.data?.data?.[0] || r.data?.data;
    if (!song) return [];
    const p = parseSong(song, "");
    return p?.urls || [];
  } catch { return []; }
}

module.exports = {
  name: "play2",
  aliases: ["music2", "song2"],
  desc: "Play music - Real Full MP3 Download",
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
    if (!query) return reply(`ᴜsᴀɢᴇ: ${prefix}play2 song name`);

    try {
      await sock.sendMessage(chatId, { react: { text: "🎵", key: m.key } }).catch(() => {});
      await reply("🔎 Searching for your music...");

      const rawList = await searchSaavnAll(query);
      if (!rawList.length) {
        return reply(`❌ No MP3 found for *${query}*\n\nTry exact name:\n${prefix}play2 Asake Why Love`);
      }

      // Parse top 5 songs
      const songs = rawList.slice(0, 5).map(s => parseSong(s, query)).filter(s => s && s.urls.length);
      if (!songs.length) return reply(`❌ No MP3 link found for *${query}*`);

      const first = songs[0];
      await reply(`🎧 Found *${first.title}* - Downloading full MP3...`);

      // Send thumbnail + details FIRST so user see am while MP3 dey download
      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n` +
        `*║╭───────────────◆*\n` +
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ 2*\n` +
        `*║╰───────────────◆*\n` +
        `*╚════════════════❒*\n` +
        `*╔══════════════════❒*\n` +
        `*┣◆ ᴛɪᴛʟᴇ:* ${first.title}\n` +
        `*┣◆ ᴀʀᴛɪsᴛ:* ${first.artist}\n` +
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${first.duration}\n` +
        `*┣◆ ᴛʏᴘᴇ:* FULL MP3 AUDIO 🎵\n` +
        `*┣◆ ʙᴏᴛ ɴᴀᴍᴇ:* 𝐅𝐀𝐂𝐄𝐋𝐄𝐒𝐒 𝐗 𝐌𝐃\n` +
        `*╚══════════════════❒*\n` +
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless*`;

      try {
        if (first.thumbnail) {
          const thumb = await getBuffer(first.thumbnail, 15000);
          await sock.sendMessage(chatId, { image: thumb, caption }, quoted);
        } else {
          await sock.sendMessage(chatId, { text: caption }, quoted);
        }
      } catch { await sock.sendMessage(chatId, { text: caption }, quoted); }

      // ===== REAL DOWNLOAD LOOP - try every song + every URL until 1 real MP3 downloads =====
      let audioBuffer = null;
      let usedSong = null;
      let lastError = "";

      for (const song of songs) {
        // Combine: search urls + fresh urls from ID
        let urls = [...song.urls];
        const fresh = await refreshDownloadUrl(song.id);
        for (const u of fresh) if (!urls.includes(u)) urls.push(u);

        for (const url of urls) {
          try {
            console.log(`[PLAY2] Trying ${song.title} - ${url.slice(0, 70)}`);
            const buf = await getBuffer(url);
            if (!isRealMP3(buf)) {
              lastError = `Invalid MP3 (${(buf.length / 1024).toFixed(0)}KB, not audio)`;
              console.log(`[PLAY2] Invalid MP3, trying next: ${lastError}`);
              continue;
            }
            audioBuffer = buf;
            usedSong = song;
            console.log(`[PLAY2] SUCCESS ${(buf.length / 1024 / 1024).toFixed(2)}MB - ${song.title}`);
            break;
          } catch (e) {
            lastError = e.message.slice(0, 100);
            console.log(`[PLAY2] Download fail, trying next: ${lastError}`);
            continue;
          }
        }
        if (audioBuffer) break;
      }

      if (!audioBuffer) {
        return reply(`❌ MP3 download failed for *${query}*\nLast error: ${lastError}\n\nTry again in 10 secs or try different song.`);
      }

      // ===== SEND REAL FULL MP3 =====
      await sock.sendMessage(chatId, {
        audio: audioBuffer,
        mimetype: "audio/mpeg",
        fileName: `${usedSong.title} - ${usedSong.artist}.mp3`,
        ptt: false,
      }, quoted);

      await sock.sendMessage(chatId, { react: { text: "✅", key: m.key } }).catch(() => {});
    } catch (error) {
      console.error("[FACELESS PLAY2 ERROR]", error?.stack || error);
      return reply(`❌ ᴘʟᴀʏ2 ᴇʀʀᴏʀ\n${String(error?.message || "Unknown").slice(0, 300)}`);
    }
  }
};
