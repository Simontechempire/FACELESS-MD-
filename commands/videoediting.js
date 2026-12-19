
// ===============================================
// FACELESS TECH - VIDEO EDITING ENGINE
// File: Commands/videoediting.js
// Real FFmpeg processing + Baileys
// ===============================================

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const MAX_INPUT = 25 * 1024 * 1024;
const MAX_OUTPUT = 90 * 1024 * 1024;
const TIMEOUT = 180000;

const HELP = `
╭━━〔 🎬 FACELESS VIDEO EDITOR 〕━━╮
┃
┃ SPEED / TIME
┃ .videoediting slow
┃ .videoediting fast
┃ .videoediting reverse
┃ .videoediting boomerang
┃ .videoediting trim 0 10
┃ .videoediting gif
┃
┃ SIZE / CROP
┃ .videoediting compress
┃ .videoediting resize 720
┃ .videoediting square
┃ .videoediting vertical
┃ .videoediting rotate
┃
┃ EFFECTS
┃ .videoediting mute
┃ .videoediting blur
┃ .videoediting grayscale
┃ .videoediting sepia
┃ .videoediting invert
┃ .videoediting bright
┃ .videoediting dark
┃ .videoediting contrast
┃ .videoediting saturate
┃
┃ STYLE
┃ .videoediting enhance
┃ .videoediting hd
┃ .videoediting vintage
┃ .videoediting neon
┃ .videoediting mirror
┃ .videoediting flip
┃ .videoediting pixelate
┃ .videoediting vignette
┃
┃ MORE
┃ .videoediting aivideo <prompt>
┃ .videoediting slideshow <prompt>
┃
┃ Reply to a video before editing.
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

Powered By Faceless Tech
`;

function runFFmpeg(args, timeout = TIMEOUT) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, args, {
      stdio: ["ignore", "ignore", "pipe"]
    });

    let errorOutput = "";
    let settled = false;

    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      if (!settled) {
        settled = true;
        reject(new Error("FFmpeg timed out."));
      }
    }, timeout);

    child.stderr.on("data", data => {
      errorOutput += data.toString();
      if (errorOutput.length > 12000) {
        errorOutput = errorOutput.slice(-12000);
      }
    });

    child.on("error", error => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        reject(new Error(
          error.code === "ENOENT"
            ? "FFmpeg is not installed or FFMPEG_PATH is incorrect."
            : error.message
        ));
      }
    });

    child.on("close", code => {
      clearTimeout(timer);

      if (settled) return;
      settled = true;

      if (code !== 0) {
        return reject(new Error(
          errorOutput.slice(-1500) || `FFmpeg exited with code ${code}`
        ));
      }

      resolve();
    });
  });
}

async function getVideo(message, from, context) {
  let target = message;

  if (!message?.message?.videoMessage) {
    const quoted = context?.quotedMessage;

    if (quoted?.videoMessage) {
      target = {
        key: {
          remoteJid: from,
          id: context.stanzaId,
          participant: context.participant,
          fromMe: false
        },
        message: quoted
      };
    } else {
      return null;
    }
  }

  const result = await downloadMediaMessage(
    target,
    "buffer",
    {},
    { logger: { level: "silent" } }
  );

  return Buffer.from(result);
}

function createTempDirectory() {
  return fs.mkdtempSync(
    path.join(os.tmpdir(), "faceless-video-")
  );
}

function safeNumber(value, min, max) {
  const number = Number(value);

  if (!Number.isFinite(number) || number < min || number > max) {
    return null;
  }

  return number;
}

function buildEdit(sub, args, input, output) {
  const base = ["-y", "-i", input];
  let filters = [];
  let extra = [];
  let audio = true;
  let gif = false;

  switch (sub) {
    case "slow":
      filters = ["setpts=2*PTS"];
      extra = ["-filter:a", "atempo=0.5"];
      break;

    case "fast":
      filters = ["setpts=0.5*PTS"];
      extra = ["-filter:a", "atempo=2"];
      break;

    case "reverse":
      filters = ["reverse"];
      extra = ["-af", "areverse"];
      break;

    case "boomerang":
      filters = [
        "split[a][b]",
        "[a]setpts=PTS-STARTPTS,split[a1][a2]",
        "[a1]null[a]",
        "[a2]reverse,setpts=PTS-STARTPTS[b]",
        "[b]concat=n=2:v=1:a=0[out]"
      ];
      // A single-pass reverse filter is not a boomerang.
      // Use a separate filter graph below.
      extra = [
        "-filter_complex",
        "[0:v]split[v1][v2];[v1]setpts=PTS-STARTPTS[a];[v2]reverse,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[outv]",
        "-map", "[outv]",
        "-map", "0:a?"
      ];
      filters = [];
      break;

    case "trim": {
      const start = safeNumber(args[1], 0, 3600);
      const end = safeNumber(args[2], 0.1, 3600);

      if (start === null || end === null || end <= start) {
        throw new Error("Usage: .videoediting trim 0 10");
      }

      extra = [
        "-ss", String(start),
        "-t", String(end - start)
      ];
      break;
    }

    case "gif":
      filters = ["fps=12,scale=480:-1:flags=lanczos"];
      extra = [
        "-loop", "0",
        "-an",
        "-f", "gif"
      ];
      audio = false;
      gif = true;
      break;

    case "compress":
      filters = [
        "scale='min(480,iw)':-2:force_original_aspect_ratio=decrease"
      ];
      extra = [
        "-c:v", "libx264",
        "-crf", "30",
        "-preset", "veryfast",
        "-c:a", "aac",
        "-b:a", "96k"
      ];
      break;

    case "resize": {
      const width = safeNumber(args[1] || 720, 144, 1920);
      if (!width) throw new Error("Usage: .videoediting resize 720");
      filters = [`scale=${Math.floor(width)}:-2`];
      break;
    }

    case "square":
      filters = [
        "crop='min(iw,ih)':'min(iw,ih)'",
        "scale=720:720"
      ];
      break;

    case "vertical":
      filters = [
        "crop='min(iw,ih*9/16)':'min(ih,iw*16/9)'",
        "scale=720:1280"
      ];
      break;

    case "rotate":
      filters = ["transpose=1"];
      break;

    case "mute":
      audio = false;
      break;

    case "blur":
      filters = ["boxblur=5:1"];
      break;

    case "grayscale":
      filters = ["hue=s=0"];
      break;

    case "sepia":
    case "vintage":
      filters = [
        "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131"
      ];
      break;

    case "invert":
      filters = ["negate"];
      break;

    case "bright":
      filters = ["eq=brightness=0.12"];
      break;

    case "dark":
      filters = ["eq=brightness=-0.15"];
      break;

    case "contrast":
      filters = ["eq=contrast=1.5"];
      break;

    case "saturate":
      filters = ["eq=saturation=1.8"];
      break;

    case "enhance":
    case "hd":
      filters = ["unsharp=5:5:1.0:5:5:0.0"];
      break;

    case "neon":
      filters = [
        "eq=saturation=2.5:contrast=1.3:brightness=0.04"
      ];
      break;

    case "mirror":
      filters = ["hflip"];
      break;

    case "flip":
      filters = ["vflip"];
      break;

    case "pixelate":
      filters = [
        "scale=iw/16:ih/16:flags=neighbor",
        "scale=iw*16:ih*16:flags=neighbor"
      ];
      break;

    case "vignette":
      filters = ["vignette=PI/4"];
      break;

    default:
      throw new Error("Unknown video edit.");
  }

  if (filters.length) {
    extra.push("-vf", filters.join(","));
  }

  if (audio && !extra.includes("-map")) {
    extra.push("-c:a", "aac");
  }

  if (!audio) {
    extra.push("-an");
  }

  if (!gif) {
    extra.push(
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p",
      "-movflags", "+faststart",
      "-f", "mp4"
    );
  }

  return {
    args: [...base, ...extra, output],
    gif
  };
}

module.exports = {
  name: "videoediting",
  aliases: ["vedit", "videoedit", "vfilter"],
  desc: "Real video editing using FFmpeg",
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
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      reply = ctx.reply || m?.reply;
    }

    if (!sock || !m || !from) {
      throw new Error("Invalid command context.");
    }

    if (!reply) {
      reply = async text => sock.sendMessage(
        from,
        { text },
        { quoted: m }
      );
    }

    const sub = String(args[0] || "list").toLowerCase();

    if (["list", "help"].includes(sub)) {
      return reply(HELP);
    }

    // AI VIDEO IS NOT CLAIMED TO BE GENERATED HERE.
    if (sub === "aivideo") {
      return reply(
        "❌ AI video generation requires a genuine video-generation service. " +
        "This command does not convert a still image into a fake video."
      );
    }

    if (sub === "slideshow") {
      return reply(
        "❌ Slideshow generation is not enabled in this FFmpeg-only version."
      );
    }

    const allowed = [
      "slow", "fast", "reverse", "boomerang", "trim", "gif",
      "compress", "resize", "square", "vertical", "rotate",
      "mute", "blur", "grayscale", "sepia", "invert",
      "bright", "dark", "contrast", "saturate", "enhance",
      "hd", "vintage", "neon", "mirror", "flip",
      "pixelate", "vignette"
    ];

    if (!allowed.includes(sub)) {
      return reply("❌ Unknown edit.\n\n" + HELP);
    }

    let directory;

    try {
      const context =
        m.message?.extendedTextMessage?.contextInfo ||
        m.message?.videoMessage?.contextInfo ||
        {};

      const video = await getVideo(m, from, context);

      if (!video) {
        return reply(
          "❌ Reply to a video or send a video with:\n" +
          ".videoediting reverse"
        );
      }

      if (video.length > MAX_INPUT) {
        return reply("❌ Maximum input video size is 25MB.");
      }

      await reply(`⏳ Processing video: ${sub}...`);

      directory = createTempDirectory();

      const input = path.join(directory, "input.mp4");
      const output = path.join(
        directory,
        sub === "gif" ? "output.gif" : "output.mp4"
      );

      fs.writeFileSync(input, video);

      const edit = buildEdit(sub, args, input, output);

      await runFFmpeg(edit.args);

      if (!fs.existsSync(output)) {
        throw new Error("FFmpeg did not create an output file.");
      }

      const result = fs.readFileSync(output);

      if (!result.length) {
        throw new Error("Output video is empty.");
      }

      if (result.length > MAX_OUTPUT) {
        throw new Error("Edited video exceeds the 90MB output limit.");
      }

      return await sock.sendMessage(
        from,
        edit.gif
          ? {
              document: result,
              mimetype: "image/gif",
              fileName: "faceless-edited.gif",
              caption: `🎬 Video converted to GIF`
            }
          : {
              video: result,
              mimetype: "video/mp4",
              caption: `🎬 Edited: ${sub}\n\nPowered By Faceless Tech`
            },
        { quoted: m }
      );

    } catch (error) {
      console.error("[FACELESS VIDEO EDITOR]", error);

      return reply(
        `❌ Video editing failed:\n${error.message}`
      );

    } finally {
      if (directory) {
        try {
          fs.rmSync(directory, {
            recursive: true,
            force: true
          });
        } catch (error) {
          console.error("[VIDEO CLEANUP]", error.message);
        }
      }
    }
  }
};
