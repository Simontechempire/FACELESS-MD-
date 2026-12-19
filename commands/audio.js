
// ================================================
// FACELESS TECH - AUDIO STICKER 30 IN 1
// File: Commands/audiosticker.js
//
// Existing dependencies:
// axios
// @whiskeysockets/baileys
//
// FFmpeg must be available on the server PATH.
// No extra npm packages or API keys.
// ================================================

const axios = require("axios");
const {
  downloadMediaMessage
} = require("@whiskeysockets/baileys");

const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");

const MAX_INPUT = 25 * 1024 * 1024;
const MAX_OUTPUT = 85 * 1024 * 1024;
const TIMEOUT = 90000;

const HEADERS = {
  "User-Agent": "Mozilla/5.0",
  "Accept": "*/*"
};

function tempFile(extension) {
  return path.join(
    os.tmpdir(),
    `faceless_${crypto.randomBytes(12).toString("hex")}.${extension}`
  );
}

function removeFile(file) {
  try {
    if (file && fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
  } catch {}
}

function runFFmpeg(args, timeout = TIMEOUT) {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"]
    });

    let stderr = "";
    let settled = false;

    const timer = setTimeout(() => {
      child.kill("SIGKILL");

      if (!settled) {
        settled = true;
        reject(new Error("FFmpeg operation timed out."));
      }
    }, timeout);

    child.stderr.on("data", data => {
      stderr += data.toString();

      if (stderr.length > 12000) {
        stderr = stderr.slice(-12000);
      }
    });

    child.on("error", error => {
      clearTimeout(timer);

      if (settled) return;
      settled = true;

      if (error.code === "ENOENT") {
        reject(new Error("FFmpeg is not installed or is not available in PATH."));
      } else {
        reject(error);
      }
    });

    child.on("close", code => {
      clearTimeout(timer);

      if (settled) return;
      settled = true;

      if (code !== 0) {
        reject(new Error(
          (stderr.trim() || `FFmpeg exited with code ${code}`).slice(-1200)
        ));
      } else {
        resolve(true);
      }
    });
  });
}

let ffmpegAvailable = null;

async function checkFFmpeg() {
  if (ffmpegAvailable !== null) return ffmpegAvailable;

  try {
    await runFFmpeg(["-version"], 10000);
    ffmpegAvailable = true;
  } catch {
    ffmpegAvailable = false;
  }

  return ffmpegAvailable;
}

function unwrapMessage(message) {
  let current = message || {};

  for (let i = 0; i < 8; i++) {
    const next =
      current.ephemeralMessage?.message ||
      current.viewOnceMessage?.message ||
      current.viewOnceMessageV2?.message ||
      current.documentWithCaptionMessage?.message;

    if (!next) break;
    current = next;
  }

  return current;
}

function getContext(m) {
  const message = unwrapMessage(m?.message);

  for (const key of Object.keys(message)) {
    const info = message[key]?.contextInfo;
    if (info) return info;
  }

  return {};
}

function identifyMedia(message) {
  const content = unwrapMessage(message);

  if (content.videoMessage) {
    return {
      type: "video",
      message: content
    };
  }

  if (content.imageMessage) {
    return {
      type: "image",
      message: content
    };
  }

  if (content.audioMessage) {
    return {
      type: "audio",
      message: content
    };
  }

  if (content.documentMessage) {
    const mime = content.documentMessage.mimetype || "";

    if (mime.startsWith("video/")) {
      return {
        type: "video",
        message: content
      };
    }

    if (mime.startsWith("image/")) {
      return {
        type: "image",
        message: content
      };
    }

    if (mime.startsWith("audio/")) {
      return {
        type: "audio",
        message: content
      };
    }
  }

  return null;
}

async function getMedia(sock, m, from) {
  const current = identifyMedia(m?.message);

  let target;
  let media;

  if (current) {
    target = m;
    media = current;
  } else {
    const context = getContext(m);
    const quoted = identifyMedia(context.quotedMessage);

    if (!quoted) return null;

    if (!context.stanzaId) {
      throw new Error("Quoted message ID is missing.");
    }

    target = {
      key: {
        remoteJid: from,
        id: context.stanzaId,
        participant: context.participant,
        participantAlt: context.participantAlt,
        fromMe: false
      },
      message: context.quotedMessage
    };

    media = quoted;
  }

  const buffer = await downloadMediaMessage(
    target,
    "buffer",
    {},
    {
      logger: sock.logger || {
        level: "silent",
        child: () => ({ level: "silent" })
      },
      reuploadRequest: sock.updateMediaMessage
        ? sock.updateMediaMessage.bind(sock)
        : undefined
    }
  );

  const data = Buffer.from(buffer);

  if (!data.length) {
    throw new Error("Media download returned an empty file.");
  }

  if (data.length > MAX_INPUT) {
    throw new Error("Media exceeds the 25 MB input limit.");
  }

  return {
    buffer: data,
    type: media.type
  };
}

function verifyOutput(file) {
  if (!fs.existsSync(file)) {
    throw new Error("FFmpeg did not create the output file.");
  }

  const size = fs.statSync(file).size;

  if (size < 100) {
    throw new Error("The converted file is empty or invalid.");
  }

  if (size > MAX_OUTPUT) {
    throw new Error("Converted file exceeds the 85 MB limit.");
  }

  return fs.readFileSync(file);
}

async function convertImageToSticker(buffer) {
  const input = tempFile("input");
  const output = tempFile("webp");

  fs.writeFileSync(input, buffer);

  try {
    await runFFmpeg([
      "-y",
      "-i", input,
      "-frames:v", "1",
      "-vf",
      "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba",
      "-c:v", "libwebp",
      "-quality", "85",
      "-compression_level", "6",
      output
    ]);

    return verifyOutput(output);
  } finally {
    removeFile(input);
    removeFile(output);
  }
}

async function convertVideoToSticker(buffer) {
  const input = tempFile("mp4");
  const output = tempFile("webp");

  fs.writeFileSync(input, buffer);

  try {
    await runFFmpeg([
      "-y",
      "-i", input,
      "-t", "8",
      "-an",
      "-vf",
      "fps=12,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p",
      "-c:v", "libwebp",
      "-quality", "70",
      "-compression_level", "4",
      "-loop", "0",
      "-preset", "default",
      output
    ]);

    return verifyOutput(output);
  } finally {
    removeFile(input);
    removeFile(output);
  }
}

async function extractAudio(buffer, voice = false) {
  const input = tempFile("mp4");
  const output = tempFile(voice ? "ogg" : "mp3");

  fs.writeFileSync(input, buffer);

  try {
    const args = [
      "-y",
      "-i", input,
      "-vn",
      "-t", "120"
    ];

    if (voice) {
      args.push(
        "-c:a", "libopus",
        "-b:a", "64k",
        "-ac", "1",
        "-ar", "48000",
        "-f", "ogg"
      );
    } else {
      args.push(
        "-c:a", "libmp3lame",
        "-b:a", "128k"
      );
    }

    args.push(output);

    await runFFmpeg(args);

    return verifyOutput(output);
  } finally {
    removeFile(input);
    removeFile(output);
  }
}

async function downloadImage(url) {
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 25000,
    maxContentLength: 15 * 1024 * 1024,
    headers: HEADERS
  });

  return Buffer.from(response.data);
}

async function sendSticker(sock, from, m, buffer) {
  return sock.sendMessage(
    from,
    { sticker: buffer },
    { quoted: m }
  );
}

async function sendTTS(sock, from, m, text) {
  if (!text) {
    throw new Error("Enter text after tts.");
  }

  if (text.length > 200) {
    throw new Error("TTS text must not exceed 200 characters.");
  }

  const url =
    "https://translate.google.com/translate_tts" +
    `?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(text)}`;

  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 30000,
    headers: HEADERS,
    maxContentLength: 5 * 1024 * 1024
  });

  const audio = Buffer.from(response.data);

  if (audio.length < 100) {
    throw new Error("TTS provider returned invalid audio.");
  }

  return sock.sendMessage(
    from,
    {
      audio,
      mimetype: "audio/mpeg",
      ptt: false
    },
    { quoted: m }
  );
}

// Actual public image sources, not generated placeholder images.
const PRESETS = {
  hug: ["waifu", "hug"],
  pat: ["waifu", "pat"],
  slap: ["waifu", "slap"],
  dance: ["waifu", "dance"],
  love: ["waifu", "waifu"],
  happy: ["waifu", "happy"],
  sad: ["waifu", "cry"],
  laugh: ["waifu", "smile"],
  cry: ["waifu", "cry"],
  hello: ["waifu", "wave"],
  bye: ["waifu", "wave"],
  birthday: ["waifu", "happy"],
  thankyou: ["waifu", "smile"],
  sorry: ["waifu", "cry"],
  funny: ["waifu", "smile"],
  cat: ["cat"],
  dog: ["dog"],
  anime: ["waifu", "waifu"],
  meme: ["meme"],
  fire: ["waifu", "smile"],
  cool: ["waifu", "smug"],
  random: ["waifu", "waifu"]
};

async function getPresetImage(name) {
  const preset = PRESETS[name];

  if (!preset) {
    throw new Error("Unknown sticker preset.");
  }

  let url;

  if (preset[0] === "waifu") {
    const response = await axios.get(
      `https://api.waifu.pics/sfw/${preset[1]}`,
      {
        timeout: 20000,
        headers: HEADERS
      }
    );

    url = response.data?.url;
  }

  if (preset[0] === "cat") {
    const response = await axios.get(
      "https://api.thecatapi.com/v1/images/search",
      {
        timeout: 20000,
        headers: HEADERS
      }
    );

    url = response.data?.[0]?.url;
  }

  if (preset[0] === "dog") {
    const response = await axios.get(
      "https://dog.ceo/api/breeds/image/random",
      {
        timeout: 20000,
        headers: HEADERS
      }
    );

    url = response.data?.message;
  }

  if (preset[0] === "meme") {
    const response = await axios.get(
      "https://meme-api.com/gimme",
      {
        timeout: 20000,
        headers: HEADERS
      }
    );

    url = response.data?.url;
  }

  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("Preset image provider returned no valid image.");
  }

  return downloadImage(url);
}

const HELP = `
╭━━〔 🎵 AUDIO STICKER 〕━━╮

Reply to media or use these commands:

1. .audiosticker
2. .audiosticker add
3. .audiosticker sticker
4. .audiosticker audio
5. .audiosticker video
6. .audiosticker extract
7. .audiosticker voice
8. .audiosticker hug
9. .audiosticker pat
10. .audiosticker slap
11. .audiosticker dance
12. .audiosticker love
13. .audiosticker happy
14. .audiosticker sad
15. .audiosticker laugh
16. .audiosticker cry
17. .audiosticker hello
18. .audiosticker bye
19. .audiosticker birthday
20. .audiosticker thankyou
21. .audiosticker sorry
22. .audiosticker funny
23. .audiosticker cat
24. .audiosticker dog
25. .audiosticker anime
26. .audiosticker meme
27. .audiosticker fire
28. .audiosticker cool
29. .audiosticker random
30. .audiosticker tts Hello there

NOTE:
A WhatsApp sticker cannot contain sound.
The main command sends a sticker and a separate audio message.

Powered By FACELESS TECH
╰━━━━━━━━━━━━━━━━━━━━━━╯
`;

module.exports = {
  name: "audiosticker",
  aliases: [
    "addaudiosticker",
    "addaudio",
    "as",
    "audios"
  ],
  desc: "30-in-1 audio and sticker tools",
  category: "Media",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;

    if (a && a.sock) {
      ({
        sock,
        m,
        args = [],
        from,
        reply
      } = a);
    } else {
      sock = a;
      m = b;

      const context = c || {};

      args = context.args || [];
      from = context.from || m?.chat || m?.from;
      reply = context.reply || m?.reply;
    }

    if (!sock || !m || !from) return;

    if (!reply) {
      reply = async text => sock.sendMessage(
        from,
        { text },
        { quoted: m }
      );
    }

    const command = String(args[0] || "").toLowerCase();
    const text = args.slice(1).join(" ").trim();

    const context = getContext(m);
    const currentMedia = identifyMedia(m.message);
    const quotedMedia = identifyMedia(context.quotedMessage);
    const hasMedia = Boolean(currentMedia || quotedMedia);

    let sub = command;

    if (!sub && hasMedia) {
      sub = "add";
    }

    if (!sub) {
      sub = "list";
    }

    if (["help", "list", "menu"].includes(sub)) {
      return reply(HELP);
    }

    try {
      if (sub === "tts") {
        await reply("🗣️ Generating speech...");

        await sendTTS(
          sock,
          from,
          m,
          text
        );

        return;
      }

      if (PRESETS[sub]) {
        if (!await checkFFmpeg()) {
          return reply("❌ FFmpeg is required to create WebP stickers.");
        }

        await reply(`⏳ Creating ${sub} sticker...`);

        const image = await getPresetImage(sub);
        const sticker = await convertImageToSticker(image);

        await sendSticker(sock, from, m, sticker);

        return;
      }

      const supported = [
        "add",
        "audiosticker",
        "addaudiosticker",
        "sticker",
        "audio",
        "extract",
        "voice",
        "video"
      ];

      if (!supported.includes(sub)) {
        return reply(`❌ Unknown command.\n\n${HELP}`);
      }

      const media = await getMedia(sock, m, from);

      if (!media) {
        return reply(
          "❌ Send or reply to a video, image or audio message.\n\n" +
          "Use .audiosticker for the combined operation."
        );
      }

      if (sub === "video") {
        if (media.type !== "video") {
          return reply("❌ Reply to a video for this command.");
        }

        return sock.sendMessage(
          from,
          {
            video: media.buffer,
            mimetype: "video/mp4",
            caption: "🎬 FACELESS VIDEO"
          },
          { quoted: m }
        );
      }

      if (sub === "audio" || sub === "extract" || sub === "voice") {
        if (!["video", "audio"].includes(media.type)) {
          return reply("❌ This operation requires video or audio.");
        }

        if (!await checkFFmpeg()) {
          return reply("❌ FFmpeg is not installed on this server.");
        }

        await reply("⏳ Extracting audio...");

        const voice = sub === "voice";
        const audio = await extractAudio(media.buffer, voice);

        return sock.sendMessage(
          from,
          {
            audio,
            mimetype: voice ? "audio/ogg; codecs=opus" : "audio/mpeg",
            ptt: voice,
            fileName: voice ? undefined : "faceless-audio.mp3"
          },
          { quoted: m }
        );
      }

      if (sub === "sticker") {
        if (!["video", "image"].includes(media.type)) {
          return reply("❌ Reply to an image or video.");
        }

        if (!await checkFFmpeg()) {
          return reply("❌ FFmpeg is not installed on this server.");
        }

        await reply("⏳ Creating sticker...");

        const sticker = media.type === "image"
          ? await convertImageToSticker(media.buffer)
          : await convertVideoToSticker(media.buffer);

        return sendSticker(sock, from, m, sticker);
      }

      if (sub === "add" ||
          sub === "audiosticker" ||
          sub === "addaudiosticker") {

        if (media.type === "image") {
          if (!await checkFFmpeg()) {
            return reply("❌ FFmpeg is not installed on this server.");
          }

          await reply("⏳ Converting image to sticker...");

          const sticker = await convertImageToSticker(media.buffer);

          await sendSticker(sock, from, m, sticker);

          return reply(
            "ℹ️ Image converted to sticker. Images do not contain audio."
          );
        }

        if (media.type !== "video") {
          return reply("❌ Reply to a video for sticker + audio.");
        }

        if (!await checkFFmpeg()) {
          return reply("❌ FFmpeg is not installed on this server.");
        }

        await reply("⏳ Creating animated sticker and extracting audio...");

        const sticker = await convertVideoToSticker(media.buffer);
        const audio = await extractAudio(media.buffer, true);

        await sendSticker(sock, from, m, sticker);

        await sock.sendMessage(
          from,
          {
            audio,
            mimetype: "audio/ogg; codecs=opus",
            ptt: true
          },
          { quoted: m }
        );

        return reply("✅ Animated sticker and voice audio sent!");
      }

    } catch (error) {
      console.error("[FACELESS AUDIOSTICKER]", error);

      return reply(
        `❌ *AUDIO STICKER ERROR*\n\n${error.message}`
      );
    }
  }
};
