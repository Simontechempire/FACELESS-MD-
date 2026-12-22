"use strict";
// Commands/download.js - FACELESS X MD - FIXED v4
// FIX: yt-dlp format bv+ba + extractorArgs array + 3 clients
// FIX: Thumbnail duplicated/broken syntax removed
// FIX: Piped try muxed first

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");

const MAX_FILE = 64 * 1024 * 1024;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";
const HEADERS = { "User-Agent": UA };
const client = axios.create({ timeout: 60000, headers: HEADERS });

let FFMPEG = "ffmpeg";
try { const s = require("ffmpeg-static"); if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG = s; } } catch {}
function runFFmpeg(args) {
  return new Promise((res, rej) => {
    const c = spawn(FFMPEG, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 90000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-500) || `FFmpeg ${code}`)); });
  });
}

function validHttpUrl(v) { try { const u = new URL(v); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; } }
function getYoutubeId(input) {
  try {
    const u = new URL(input); let id = null;
    if (u.hostname.includes("youtu.be")) id = u.pathname.split("/").filter(Boolean)[0];
    else id = u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1];
    return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? id : null;
  } catch { return null; }
}
function safeFilename(v, fb = "download") { return String(v || fb).replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/\s+/g, " ").trim().slice(0, 90) || fb; }
function formatViews(n) { n = Number(n || 0); if (n >= 1e6) return (n / 1e6).toFixed(1) + "M"; if (n >= 1e3) return (n / 1e3).toFixed(1) + "K"; return String(n); }
function formatDuration(sec) { sec = Number(sec || 0); if (!sec) return "Unknown"; const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; if (h) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`; return `${m}:${String(s).padStart(2, "0")}`; }

async function fetchBuffer(url, extraHeaders = {}) {
  const r = await client.get(url, { responseType: "arraybuffer", maxContentLength: MAX_FILE, maxBodyLength: MAX_FILE, headers: extraHeaders });
  const buf = Buffer.from(r.data);
  if (!buf.length) throw new Error("Empty file from provider");
  if (buf.length > MAX_FILE) throw new Error("File > 64MB - WhatsApp limit");
  return { buffer: buf, mime: r.headers["content-type"]?.split(";")[0] || "application/octet-stream" };
}
async function fetchJson(url) { const r = await client.get(url, { headers: { Accept: "application/json" } }); return r.data; }

async function getYoutubeInfo(id) {
  try {
    const res = await yts({ videoId: id });
    const v = res.videos?.[0] || res;
    if (v && v.title) return { title: v.title, author: v.author?.name || "Unknown", duration: formatDuration(v.seconds || v.duration), views: formatViews(v.views), likes: "-", thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url: `https://youtube.com/watch?v=${id}` };
  } catch {}
  try {
    const o = await fetchJson(`https://www.youtube.com/oembed?url=https://youtube.com/watch?v=${id}&format=json`);
    if (o?.title) return { title: o.title, author: o.author_name || "Unknown", duration: "Unknown", views: "Unknown", likes: "-", thumbnail: o.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url: `https://youtube.com/watch?v=${id}` };
  } catch {}
  return { title: "YouTube Video", author: "Unknown", duration: "Unknown", views: "Unknown", likes: "-", thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, url: `https://youtube.com/watch?v=${id}` };
}
async function sendDetails(sock, from, m, info, type) {
  const caption = `📥 *DOWNLOAD DETAILS*\n\n🎬 *Title:* ${info.title}\n👤 *Channel:* ${info.author}\n⏱️ *Duration:* ${info.duration}\n👁️ *Views:* ${info.views}\n👍 *Likes:* ${info.likes}\n🎧 *Type:* ${type}\n🔗 *Link:* ${info.url}\n\n© FACELESS X MD`;
  try {
    if (info.thumbnail) {
      const { buffer } = await fetchBuffer(info.thumbnail);
      await sock.sendMessage(from, { image: buffer, caption }, { quoted: m });
      return;
    }
  } catch {}
  await sock.sendMessage(from, { text: caption }, { quoted: m });
}

const PIPED = ["https://piped.video", "https://pipedapi.kavin.rocks", "https://pipedapi-libre.kavin.rocks", "https://pipedapi.adminforge.de", "https://pipedapi.leptons.xyz", "https://pipedapi.drgns.space"];

async function downloadPipedAudio(videoId) {
  for (const base of PIPED) {
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const streams = r.data?.audioStreams || [];
      if (!streams.length) continue;
      streams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const { buffer } = await fetchBuffer(streams[0].url);
      if (buffer.length > 1000) return buffer;
    } catch (e) { console.log("[DL Piped Audio Fail]", base, e.message.slice(0, 80)); continue; }
  }
  throw new Error("Piped audio failed");
}

async function downloadPipedVideo(videoId) {
  for (const base of PIPED) {
    const tmp = os.tmpdir();
    const vP = path.join(tmp, `dl_v_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    const aP = path.join(tmp, `dl_a_${Date.now()}_${Math.random().toString(36).slice(2)}.m4a`);
    const oP = path.join(tmp, `dl_o_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    try {
      const r = await axios.get(`${base}/streams/${videoId}`, { timeout: 15000, headers: HEADERS });
      const vStreams = r.data?.videoStreams || [];
      const aStreams = r.data?.audioStreams || [];
      if (!vStreams.length) continue;
      // MUXED FIRST
      const muxed = vStreams.find(x => x.mimeType?.includes("mp4") && x.videoOnly === false) || vStreams.find(x => !x.videoOnly);
      if (muxed && muxed.url) {
        try { const { buffer } = await fetchBuffer(muxed.url); if (buffer.length > 10000) return buffer; } catch {}
      }
      if (!aStreams.length) continue;
      let vs = vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("720p")) || vStreams.find(x => x.mimeType?.includes("mp4") && x.quality?.includes("480p")) || vStreams.find(x => x.mimeType?.includes("mp4")) || vStreams[0];
      aStreams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      const as = aStreams[0];
      const vBuf = (await fetchBuffer(vs.url)).buffer;
      const aBuf = (await fetchBuffer(as.url)).buffer;
      fs.writeFileSync(vP, vBuf); fs.writeFileSync(aP, aBuf);
      await runFFmpeg(["-y", "-i", vP, "-i", aP, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-shortest", "-movflags", "+faststart", oP]);
      const out = fs.readFileSync(oP);
      if (out.length > 1000) return out;
    } catch (e) { console.log("[DL Piped Video Fail]", base, e.message.slice(0, 80)); }
    finally { for (const p of [vP, aP, oP]) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} } }
  }
  throw new Error("Piped video failed");
}

async function downloadSoundCloud(query) {
  const r = await axios.get(`https://soundcloud.com/search/sounds?q=${encodeURIComponent(query)}`, { headers: HEADERS, timeout: 15000 });
  const match = r.data.match(/soundcloud\.com\/[^"]+\/[^"\/\s]+/g);
  if (!match) throw new Error("No SoundCloud result");
  const url = "https://" + match.find(u => !u.includes("/search") && !u.includes("/tags"));
  if (!url) throw new Error("No SC url");
  const tmp = path.join(os.tmpdir(), `dl_sc_${Date.now()}.mp3`);
  await ytdlp(url, { output: tmp, format: "bestaudio/best", noPlaylist: true, quiet: true, noWarnings: true });
  if (!fs.existsSync(tmp)) throw new Error("SC no file");
  const buf = fs.readFileSync(tmp); try { fs.unlinkSync(tmp); } catch {}
  if (!buf.length) throw new Error("SC empty");
  return buf;
}

// ===== FIXED yt-dlp =====
async function downloadYtdlpLast(url, isAudio) {
  const clients = ["android", "ios", "tv"];
  let lastErr = null;
  for (const clientName of clients) {
    const tmp = path.join(os.tmpdir(), `dl_yt_${Date.now()}_${clientName}.${isAudio ? "m4a" : "mp4"}`);
    try {
      await ytdlp(url, {
        output: tmp,
        format: isAudio ? "bestaudio[ext=m4a]/bestaudio/best" : "bv*[height<=720]+ba/best[height<=720]/best",
        mergeOutputFormat: isAudio ? undefined : "mp4",
        remuxVideo: isAudio ? undefined : "mp4",
        noPlaylist: true, quiet: true, noWarnings: true, noCheckCertificates: true,
        extractorArgs: [`youtube:player_client=${clientName}`],
        addHeader: ["User-Agent:Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36"],
        retries: 2, fragmentRetries: 2,
      });
      if (!fs.existsSync(tmp)) throw new Error("yt-dlp no file");
      const buf = fs.readFileSync(tmp); try { fs.unlinkSync(tmp); } catch {}
      if (!buf.length || buf.length < 1000) throw new Error("yt-dlp empty");
      return buf;
    } catch (e) {
      lastErr = e;
      console.log(`[DL yt-dlp Fail ${clientName}]`, String(e.message||e).slice(0,200));
      try { if (fs.existsSync(tmp)) fs.unlinkSync(tmp); } catch {}
      // If not YouTube, no need try other clients - break after first for TikTok/IG etc
      if (!url.includes("youtube") && !url.includes("youtu.be")) break;
    }
  }
  throw new Error("yt-dlp failed: " + String(lastErr?.message||"").slice(0,200));
}

async function downloadYoutubeSmart(url, id, isAudio, titleForSC) {
  const errors = [];
  if (isAudio) {
    try { return { buffer: await downloadPipedAudio(id), method: "Piped" }; } catch (e) { errors.push("Piped: " + e.message.slice(0, 60)); }
    try { return { buffer: await downloadSoundCloud(titleForSC || url), method: "SoundCloud" }; } catch (e) { errors.push("SoundCloud: " + e.message.slice(0, 60)); }
    try { return { buffer: await downloadYtdlpLast(url, true), method: "yt-dlp" }; } catch (e) { errors.push("yt-dlp: " + e.message.slice(0, 60)); }
  } else {
    try { return { buffer: await downloadPipedVideo(id), method: "Piped" }; } catch (e) { errors.push("Piped: " + e.message.slice(0, 60)); }
    try { return { buffer: await downloadYtdlpLast(url, false), method: "yt-dlp" }; } catch (e) { errors.push("yt-dlp: " + e.message.slice(0, 60)); }
  }
  throw new Error("All download methods failed. YouTube blocked Render IP.\n" + errors.join(" | "));
}

module.exports = {
  name: "download",
  aliases: ["dl", "down", "get"],
  desc: "Download media - FIXED v4",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from || m?.key?.remoteJid; reply = ctx.reply || m?.reply; }
    if (!sock || !from) throw new Error("Missing chat context");
    if (!reply) reply = t => sock.sendMessage(from, { text: String(t) }, { quoted: m });
    args = Array.isArray(args) ? args.map(String) : String(args).split(/\s+/);
    const sub = (args[0] || "help").toLowerCase();
    const input = args.slice(1).join(" ").trim();
    const quoted = m ? { quoted: m } : {};
    const menu = "📥 *FACELESS DOWNLOAD*\n\n*YOUTUBE*\n• .download youtube <link>\n• .download ytaudio <link>\n• .download song <name>\n• .download thumbnail <link>\n\n*SOCIAL*\n• .download tiktok <link>\n• .download twitter <link>\n• .download instagram <link>\n• .download facebook <link>\n\n*IMAGES & FILES*\n• .download image <search>\n• .download wallpaper <search>\n• .download meme\n• .download gif <search>\n• .download sticker <direct image URL>\n• .download pinterest <direct image URL>\n• .download file <direct file URL>\n• .download qr <text>\n\nPiped -> SoundCloud -> yt-dlp.";

    if (["help", "list", "menu"].includes(sub)) return reply(menu);

    try {
      if (["youtube", "ytvideo", "video", "ytaudio", "audio"].includes(sub)) {
        if (!input) return reply(`Usage: .download ${sub} <YouTube link>`);
        const id = getYoutubeId(input);
        if (!id) return reply("Invalid YouTube link.");
        const isAudio = ["ytaudio", "audio"].includes(sub);
        const info = await getYoutubeInfo(id);
        await sendDetails(sock, from, m, info, isAudio ? "Audio (MP3/M4A)" : "Video (MP4 720p)");
        await reply(`⏳ Downloading ${isAudio ? "audio" : "video"}... trying Piped → ${isAudio ? "SoundCloud → " : ""}yt-dlp`);
        const { buffer, method } = await downloadYoutubeSmart(input, id, isAudio, info.title);
        if (isAudio) return sock.sendMessage(from, { audio: buffer, mimetype: "audio/mp4", fileName: `${safeFilename(info.title)}.m4a`, ptt: false }, quoted);
        return sock.sendMessage(from, { video: buffer, mimetype: "video/mp4", caption: `📥 ${info.title}\n👤 ${info.author} | ⏱️ ${info.duration} | Via ${method}\n© FACELESS X MD` }, quoted);
      }

      if (sub === "song") {
        if (!input) return reply("Usage: .download song <song name>");
        await reply("🔎 Searching song...");
        const res = await yts(input);
        const v = res.videos?.[0];
        if (!v) throw new Error("No song found");
        const info = { title: v.title, author: v.author?.name || "Unknown", duration: formatDuration(v.seconds), views: formatViews(v.views), likes: "-", thumbnail: v.thumbnail, url: v.url };
        await sendDetails(sock, from, m, info, "Audio (Song)");
        await reply("⏳ Downloading audio...");
        const { buffer } = await downloadYoutubeSmart(v.url, v.videoId, true, `${v.title} ${v.author?.name || ""}`);
        return sock.sendMessage(from, { audio: buffer, mimetype: "audio/mp4", fileName: `${safeFilename(v.title)}.m4a` }, quoted);
      }

      if (["tiktok", "instagram", "facebook", "fb", "ig"].includes(sub)) {
        if (!input) return reply(`Usage: .download ${sub} <public link>`);
        if (!validHttpUrl(input)) return reply("Invalid URL.");
        await reply("⏳ Downloading via yt-dlp...");
        try {
          const buf = await downloadYtdlpLast(input, false);
          return sock.sendMessage(from, { video: buf, mimetype: "video/mp4", caption: `📥 ${sub} - FACELESS X MD` }, quoted);
        } catch (e) {
          console.log("[DL] yt-dlp social failed:", e.message);
          if (sub === "tiktok") {
            await reply("⚠️ Trying TikTok backup API...");
            const data = await fetchJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(input)}`);
            const url = data?.data?.play || data?.data?.wmplay;
            if (!url) throw new Error("TikTok backup also failed - link may be private");
            const { buffer } = await fetchBuffer(url);
            return sock.sendMessage(from, { video: buffer, mimetype: "video/mp4", caption: `🎵 ${data.data.title || ""}` }, quoted);
          }
          throw new Error("Could not download - link may be private / login required. Try a public link.");
        }
      }

      if (sub === "twitter" || sub === "x") {
        if (!input) return reply("Usage: .download twitter <post link>");
        const postId = (() => { try { return new URL(input).pathname.match(/status\/(\d+)/)?.[1]; } catch { return null; } })();
        if (!postId) return reply("Invalid X post link.");
        await reply("⏳ Getting X media...");
        try {
          const buf = await downloadYtdlpLast(input, false);
          return sock.sendMessage(from, { video: buf, mimetype: "video/mp4", caption: "🐦 X / Twitter" }, quoted);
        } catch {
          const data = await fetchJson(`https://api.vxtwitter.com/Twitter/status/${postId}`);
          const media = data?.media_extended?.find(x => x?.url);
          if (!media?.url) throw new Error("No public media in this post");
          const { buffer } = await fetchBuffer(media.url);
          if (media.type === "video") return sock.sendMessage(from, { video: buffer, mimetype: "video/mp4", caption: "🐦 X / Twitter" }, quoted);
          return sock.sendMessage(from, { image: buffer, caption: "🐦 X / Twitter" }, quoted);
        }
      }

      if (sub === "image" || sub === "wallpaper") {
        if (!input) return reply(`Usage: .download ${sub} <search words>`);
        await reply("🔎 Searching Wikimedia...");
        const search = await fetchJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", generator: "search", gsrsearch: input, gsrnamespace: "6", gsrlimit: "10", prop: "imageinfo", iiprop: "url|mime", iiurlwidth: "1000", format: "json" }).toString());
        const pages = Object.values(search?.query?.pages || {});
        const page = pages.find(p => p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url);
        if (!page) throw new Error("No image found");
        const { buffer } = await fetchBuffer(page.imageinfo[0].thumburl || page.imageinfo[0].url);
        return sock.sendMessage(from, { image: buffer, caption: `🖼️ ${page.title.replace(/^File:/, "")}` }, quoted);
      }
      if (sub === "meme") {
        const data = await fetchJson("https://meme-api.com/gimme");
        if (!data?.url) throw new Error("Meme provider returned nothing");
        const { buffer } = await fetchBuffer(data.url);
        return sock.sendMessage(from, { image: buffer, caption: data.title || "😂 Meme" }, quoted);
      }
      if (sub === "gif") {
        if (!input) return reply("Usage: .download gif <search>");
        const search = await fetchJson("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", generator: "search", gsrsearch: `${input} filetype:gif`, gsrnamespace: "6", gsrlimit: "10", prop: "imageinfo", iiprop: "url|mime", format: "json" }).toString());
        const pages = Object.values(search?.query?.pages || {});
        const page = pages.find(p => p.imageinfo?.[0]?.mime === "image/gif");
        if (!page) throw new Error("No GIF found");
        const { buffer } = await fetchBuffer(page.imageinfo[0].url);
        return sock.sendMessage(from, { video: buffer, mimetype: "image/gif", gifPlayback: true, caption: `🎞️ ${page.title.replace(/^File:/, "")}` }, quoted);
      }
      if (sub === "sticker") {
        if (!input) return reply("Usage: .download sticker <direct image URL>");
        await reply("⏳ Making REAL sticker...");
        const { buffer } = await fetchBuffer(input);
        const inP = path.join(os.tmpdir(), `dl_stk_${Date.now()}.input`);
        const outP = path.join(os.tmpdir(), `dl_stk_${Date.now()}.webp`);
        fs.writeFileSync(inP, buffer);
        try {
          await runFFmpeg(["-y", "-i", inP, "-frames:v", "1", "-vf", "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba", "-c:v", "libwebp", "-quality", "85", outP]);
          const webp = fs.readFileSync(outP);
          if (webp.toString("ascii", 0, 4) !== "RIFF" || webp.toString("ascii", 8, 12) !== "WEBP") throw new Error("Not WebP");
          return sock.sendMessage(from, { sticker: webp }, quoted);
        } finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
      }
      if (sub === "pinterest") {
        if (!input) return reply("Usage: .download pinterest <direct image URL>");
        const { buffer } = await fetchBuffer(input);
        return sock.sendMessage(from, { image: buffer, caption: "📌 Pinterest" }, quoted);
      
       // ===== FIXED THUMBNAIL - was duplicated + broken string =====
      if (sub === "thumbnail") {
        if (!input) return reply("Usage: .download thumbnail <YouTube link>");
        const id = getYoutubeId(input); if (!id) return reply("Invalid YouTube link.");
        for (const u of [`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`]) {
          try { const { buffer, mime } = await fetchBuffer(u); if (mime.startsWith("image/")) return sock.sendMessage(from, { image: buffer, caption: "🖼️ Thumbnail" }, quoted); } catch {}
        }
        throw new Error("Thumbnail unavailable");
      }
      if (sub === "qr") {
        if (!input) return reply("Usage: .download qr <text>");
        const { buffer } = await fetchBuffer("https://api.qrserver.com/v1/create-qr-code/?" + new URLSearchParams({ size: "500x500", data: input }).toString());
        return sock.sendMessage(from, { image: buffer, caption: `QR: ${input}` }, quoted);
      }
      if (sub === "file") {
        if (!input) return reply("Usage: .download file <direct file URL>");
        const { buffer, mime } = await fetchBuffer(input);
        const name = decodeURIComponent(new URL(input).pathname.split("/").pop() || "file");
        return sock.sendMessage(from, { document: buffer, mimetype: mime, fileName: safeFilename(name, "file") }, quoted);
      }

      return reply(`❌ Unknown download command.\n\n${menu}`);
    } catch (error) {
      console.error("[FACELESS DOWNLOAD]", error?.stack || error);
      return reply(`❌ Download failed: ${String(error?.message || "Unknown").slice(0, 350)}`);
    }
  }
};
   
