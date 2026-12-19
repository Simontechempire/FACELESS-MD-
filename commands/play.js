
"use strict";

// FACELESS - PLAY MUSIC
// CommonJS compatible.
// Uses yt-dlp executable for real search and audio download.
// No hardcoded API keys or shell-interpolated user input.

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

const MAX_SIZE = 80 * 1024 * 1024;
const TIMEOUT = 180000;

function run(command, args, timeout = TIMEOUT) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", chunk => {
      stdout += chunk.toString();
      if (stdout.length > 10 * 1024 * 1024) {
        child.kill("SIGKILL");
        reject(new Error("Command output exceeded the limit."));
      }
    });

    child.stderr.on("data", chunk => {
      stderr += chunk.toString();
      if (stderr.length > 1024 * 1024) {
        stderr = stderr.slice(-1024 * 1024);
      }
    });

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Download timed out."));
    }, timeout);

    child.on("error", error => {
      clearTimeout(timer);
      reject(error);
    });

    child.on("close", code => {
      clearTimeout(timer);

      if (code !== 0) {
        return reject(
          new Error(stderr.trim().slice(-700) || `yt-dlp exited with code ${code}`)
        );
      }

      resolve({ stdout: stdout.trim(), stderr });
    });
  });
}

function safeTitle(value) {
  return String(value || "faceless-audio")
    .replace(/[\\/:*?"<>|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70) || "faceless-audio";
}

function duration(seconds) {
  if (!Number.isFinite(Number(seconds))) return "UNKNOWN";

  const n = Math.floor(Number(seconds));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;

  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

async function ytSearch(query) {
  const result = await run("yt-dlp", [
    "--dump-single-json",
    "--flat-playlist",
    "--no-warnings",
    "--no-playlist",
    `ytsearch1:${query}`
  ], 60000);

  const data = JSON.parse(result.stdout);
  const entry = data.entries?.find(item => item && item.id);

  if (!entry) return null;

  return {
    id: entry.id,
    title: entry.title || "Unknown title",
    url: entry.webpage_url || `https://www.youtube.com/watch?v=${entry.id}`,
    author: entry.uploader || entry.channel || "Unknown",
    duration: duration(entry.duration),
    views: Number(entry.view_count || 0),
    thumbnail:
      entry.thumbnail ||
      entry.thumbnails?.[entry.thumbnails.length - 1]?.url ||
      null
  };
}

function getMime(extension) {
  const ext = extension.toLowerCase();

  const types = {
    mp3: "audio/mpeg",
    m4a: "audio/mp4",
    mp4: "audio/mp4",
    webm: "audio/webm",
    opus: "audio/ogg; codecs=opus",
    ogg: "audio/ogg",
    aac: "audio/aac",
    flac: "audio/flac",
    wav: "audio/wav"
  };

  return types[ext] || "application/octet-stream";
}

async function downloadAudio(videoUrl) {
  const tempDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "faceless-play-")
  );

  try {
    const outputTemplate = path.join(tempDir, "audio.%(ext)s");

    await run("yt-dlp", [
      "--no-warnings",
      "--no-playlist",
      "--no-part",
      "-f", "bestaudio/best",
      "-o", outputTemplate,
      videoUrl
    ], TIMEOUT);

    const files = await fs.promises.readdir(tempDir);

    const filename = files.find(file =>
      file.startsWith("audio.") &&
      !file.endsWith(".part") &&
      !file.endsWith(".ytdl")
    );

    if (!filename) {
      throw new Error("yt-dlp did not produce an audio file.");
    }

    const filePath = path.join(tempDir, filename);
    const stat = await fs.promises.stat(filePath);

    if (!stat.size) throw new Error("Downloaded audio is empty.");
    if (stat.size > MAX_SIZE) {
      throw new Error("Audio exceeds the 80 MB WhatsApp limit.");
    }

    const extension = path.extname(filename).slice(1) || "audio";
    const buffer = await fs.promises.readFile(filePath);

    return {
      buffer,
      extension,
      mimetype: getMime(extension)
    };
  } finally {
    await fs.promises.rm(tempDir, {
      recursive: true,
      force: true
    }).catch(() => {});
  }
}

async function getThumbnail(url) {
  if (!url) return null;

  try {
    const response = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 20000,
      maxContentLength: 5 * 1024 * 1024,
      headers: { "User-Agent": "Mozilla/5.0" }
    });

    const mime = response.headers["content-type"] || "";

    if (!mime.startsWith("image/")) return null;

    return Buffer.from(response.data);
  } catch {
    return null;
  }
}

module.exports = {
  name: "play",
  aliases: ["music"],

  desc: "Search and download audio",
  category: "Download",

  execute: async (a, b, c) => {
    let sock, m, args, ctx;

    // Object-style command loader
    if (a && a.sock) {
      sock = a.sock;
      m = a.m;
      args = a.args || [];
      ctx = a;
    } else {
      // Positional command loader
      sock = a;
      m = b;
      args = Array.isArray(c?.args) ? c.args : Array.isArray(c) ? c : [];
      ctx = c || {};
    }

    const chatId =
      ctx?.from ||
      m?.key?.remoteJid ||
      m?.chat ||
      m?.from;

    if (!sock || !chatId) return;

    const quoted = m?.key ? { quoted: m } : {};
    const prefix = ctx?.prefix || ".";

    const reply = async text => {
      if (typeof ctx?.reply === "function") {
        return ctx.reply(text);
      }

      if (typeof m?.reply === "function") {
        return m.reply(text);
      }

      return sock.sendMessage(chatId, { text }, quoted);
    };

    const query = args.join(" ").trim();

    if (!query) {
      return reply(`ᴜsᴀɢᴇ: ${prefix}play song name`);
    }

    try {
      await sock.sendMessage(chatId, {
        react: { text: "🎵", key: m.key }
      }).catch(() => {});

      await reply("🔎 Searching for your music...");

      const video = await ytSearch(query);

      if (!video) {
        return reply("❌ No matching video was found.");
      }

      const title = safeTitle(video.title);
      const artist = video.author || "UNKNOWN";

      const caption =
        `*╔═══ Faceless x bot 」═══❒*\n` +
        `*║╭───────────────◆*\n` +
        `*║│ ❍ ᴘʟᴀʏ ᴍᴜsɪᴄ*\n` +
        `*║╰───────────────◆*\n` +
        `*╚════════════════❒*\n` +
        `*╔══════════════════❒*\n` +
        `*┣◆ ᴛɪᴛʟᴇ:* ${video.title}\n` +
        `*┣◆ ᴀʀᴛɪsᴛ:* ${artist}\n` +
        `*┣◆ ᴄʜᴀɴɴᴇʟ:* ${artist}\n` +
        `*┣◆ ᴅᴜʀᴀᴛɪᴏɴ:* ${video.duration}\n` +
        `*┣◆ ᴠɪᴇᴡs:* ${video.views.toLocaleString()}\n` +
        `*┣◆ ʙᴏᴛ ɴᴀᴍᴇ:* sᴛᴏʀᴍ ᴄʏʙᴇʀ ᴍᴅ\n` +
        `*┣◆ ᴅᴀᴛᴇ:* ${new Date().toLocaleDateString()}\n` +
        `*╚══════════════════❒*\n` +
        `> *◇ ᴘᴏᴡᴇʀᴇᴅ ʙʏ Faceless*`;

      const thumbnail = await getThumbnail(video.thumbnail);

      if (thumbnail) {
        await sock.sendMessage(chatId, {
          image: thumbnail,
          caption
        }, quoted);
      } else {
        await sock.sendMessage(chatId, {
          text: caption
        }, quoted);
      }

      await reply("⏳ Downloading audio...");

      const audio = await downloadAudio(video.url);

      await sock.sendMessage(chatId, {
        audio: audio.buffer,
        mimetype: audio.mimetype,
        fileName: `${title}.${audio.extension}`,
        ptt: false
      }, quoted);

      await sock.sendMessage(chatId, {
        react: { text: "✅", key: m.key }
      }).catch(() => {});

      console.log("[FACELESS PLAY] Download completed:", title);

    } catch (error) {
      console.error("[FACELESS PLAY ERROR]", error?.stack || error);

      const message = String(error?.message || "Unknown error").slice(0, 250);

      return reply(
        `❌ ᴘʟᴀʏ ᴇʀʀᴏʀ\n${message}\n\n` +
        `Check that yt-dlp is installed and accessible on the server.`
      );
    }
  }
};
