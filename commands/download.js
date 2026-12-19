
// Commands/download.js
// FACELESS - REAL DOWNLOADS
// Node.js + existing axios only. No API keys or extra npm packages.
// Public providers can rate-limit or change; no unlimited-download guarantee.

const axios = require("axios");

const MAX_FILE = 64 * 1024 * 1024; // 64 MB WhatsApp-safe limit
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36";

const YT_HOSTS = [
  "https://inv.nadeko.net",
  "https://invidious.0011.lt",
  "https://inv.us.projectsegfau.lt"
];

const client = axios.create({
  timeout: 60000,
  maxContentLength: MAX_FILE,
  maxBodyLength: MAX_FILE,
  headers: { "User-Agent": UA }
});

function validHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

async function fetchBuffer(url, timeout = 60000) {
  if (!validHttpUrl(url)) throw new Error("Invalid download URL.");

  const response = await client.get(url, {
    responseType: "arraybuffer",
    timeout,
    maxContentLength: MAX_FILE,
    maxBodyLength: MAX_FILE
  });

  const buffer = Buffer.from(response.data);

  if (!buffer.length) throw new Error("The server returned an empty file.");
  if (buffer.length > MAX_FILE) throw new Error("File is larger than 64 MB.");

  return {
    buffer,
    mime: response.headers["content-type"]?.split(";")[0] || "application/octet-stream",
    size: buffer.length
  };
}

async function fetchJson(url, timeout = 25000) {
  if (!validHttpUrl(url)) throw new Error("Invalid provider URL.");

  const response = await client.get(url, {
    timeout,
    headers: { Accept: "application/json" }
  });

  return response.data;
}

function getYoutubeId(input) {
  try {
    const u = new URL(input);
    let id = null;

    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.split("/").filter(Boolean)[0];
    } else {
      id =
        u.searchParams.get("v") ||
        u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1];
    }

    return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}

async function ytInfo(id) {
  let lastError;

  for (const host of YT_HOSTS) {
    try {
      const data = await fetchJson(
        `${host}/api/v1/videos/${encodeURIComponent(id)}`,
        25000
      );

      if (data?.videoId && data?.title) return data;
      lastError = new Error("Invalid video information.");
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(
    lastError?.message || "All public YouTube providers are unavailable."
  );
}

async function ytSearch(query) {
  for (const host of YT_HOSTS) {
    try {
      const data = await fetchJson(
        `${host}/api/v1/search?q=${encodeURIComponent(query)}&type=video`,
        20000
      );

      const video = Array.isArray(data)
        ? data.find(item => item.type === "video" && item.videoId)
        : null;

      if (video) return video;
    } catch {}
  }

  return null;
}

// Invidious formatStreams are combined video/audio streams.
// Do not send an adaptive video-only stream as a complete MP4.
function pickMp4(info) {
  const formats = Array.isArray(info.formatStreams)
    ? info.formatStreams
    : [];

  const videos = formats
    .filter(f =>
      f.url &&
      String(f.type || "").toLowerCase().includes("video/mp4")
    )
    .sort((a, b) => {
      const qa = parseInt(a.qualityLabel || "0", 10) || 0;
      const qb = parseInt(b.qualityLabel || "0", 10) || 0;
      return qb - qa;
    });

  return videos[0] || null;
}

function pickAudio(info) {
  const formats = Array.isArray(info.adaptiveFormats)
    ? info.adaptiveFormats
    : [];

  const audios = formats
    .filter(f =>
      f.url &&
      String(f.type || "").toLowerCase().startsWith("audio/")
    )
    .sort((a, b) => {
      const ba = Number(a.bitrate || 0);
      const bb = Number(b.bitrate || 0);
      return bb - ba;
    });

  return audios[0] || null;
}

function audioMime(format) {
  const type = String(format?.type || "").split(";")[0].toLowerCase();

  if (type.startsWith("audio/")) return type;
  return "audio/mp4";
}

function audioExtension(mime) {
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("mp4")) return "m4a";
  if (mime.includes("mpeg")) return "mp3";
  return "audio";
}

function safeFilename(value, fallback = "download") {
  return String(value || fallback)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90) || fallback;
}

function getDirectFilename(url) {
  try {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "");
    return safeFilename(name, "downloaded_file");
  } catch {
    return "downloaded_file";
  }
}

module.exports = {
  name: "download",
  aliases: ["dl", "down", "get"],
  desc: "Download media from supported public sources",
  category: "Download",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;

    if (a && a.sock) {
      ({ sock, m, args = [], from, reply } = a);
    } else {
      sock = a;
      m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from || m?.key?.remoteJid;
      reply = ctx.reply || m?.reply;
    }

    if (!sock || !from) {
      throw new Error("Download command is missing its WhatsApp chat context.");
    }

    if (!reply) {
      reply = text =>
        sock.sendMessage(from, { text: String(text) }, { quoted: m });
    }

    args = Array.isArray(args) ? args.map(String) : String(args).split(/\s+/);

    const sub = (args[0] || "help").toLowerCase();
    const input = args.slice(1).join(" ").trim();
    const quoted = m ? { quoted: m } : {};

    const menu =
      "📥 *FACELESS DOWNLOAD*\n\n" +
      "*YOUTUBE*\n" +
      "• .download youtube <link>\n" +
      "• .download ytaudio <link>\n" +
      "• .download song <name>\n" +
      "• .download thumbnail <link>\n\n" +
      "*SOCIAL MEDIA*\n" +
      "• .download tiktok <link>\n" +
      "• .download twitter <link>\n\n" +
      "*IMAGES & FILES*\n" +
      "• .download image <search words>\n" +
      "• .download wallpaper <search words>\n" +
      "• .download meme\n" +
      "• .download gif <search words>\n" +
      "• .download sticker <direct image URL>\n" +
      "• .download pinterest <direct image URL>\n" +
      "• .download file <direct file URL>\n" +
      "• .download qr <text>\n\n" +
      "No API key or extra npm package required.\n" +
      "Public download services may have limits.";

    async function sendVideo(buffer, caption) {
      return sock.sendMessage(
        from,
        {
          video: buffer,
          mimetype: "video/mp4",
          caption: String(caption || "📥 Downloaded")
        },
        quoted
      );
    }

    async function sendImage(buffer, caption) {
      return sock.sendMessage(
        from,
        { image: buffer, caption: String(caption || "📥 Downloaded") },
        quoted
      );
    }

    async function sendAudio(buffer, mime, title) {
      const extension = audioExtension(mime);

      return sock.sendMessage(
        from,
        {
          audio: buffer,
          mimetype: mime,
          fileName: `${safeFilename(title, "audio")}.${extension}`,
          ptt: false
        },
        quoted
      );
    }

    async function sendYoutubeAudio(id, title) {
      const info = await ytInfo(id);
      const format = pickAudio(info);

      if (!format) {
        throw new Error("No downloadable audio stream was returned.");
      }

      const result = await fetchBuffer(format.url);
      return sendAudio(result.buffer, audioMime(format), title || info.title);
    }

    if (["help", "list", "menu"].includes(sub)) {
      return reply(menu);
    }

    try {
      // YOUTUBE VIDEO
      if (["youtube", "ytvideo", "video"].includes(sub)) {
        if (!input) return reply("Usage: .download youtube <YouTube link>");

        const id = getYoutubeId(input);
        if (!id) return reply("Invalid YouTube link.");

        await reply("⏳ Getting YouTube video information...");

        const info = await ytInfo(id);
        const format = pickMp4(info);

        if (!format) {
          throw new Error(
            "No combined MP4 stream is available. I will not send a silent video-only stream."
          );
        }

        const result = await fetchBuffer(format.url);

        return sendVideo(
          result.buffer,
          `📥 ${info.title || "YouTube video"}`
        );
      }

      // YOUTUBE AUDIO
      if (["ytaudio", "audio"].includes(sub)) {
        if (!input) return reply("Usage: .download ytaudio <YouTube link>");

        const id = getYoutubeId(input);
        if (!id) return reply("Invalid YouTube link.");

        await reply("⏳ Getting YouTube audio...");
        return await sendYoutubeAudio(id, "YouTube audio");
      }

      // SONG SEARCH
      if (sub === "song") {
        if (!input) return reply("Usage: .download song <song name>");

        await reply("🔎 Searching for the song...");

        const found = await ytSearch(input);
        if (!found) throw new Error("No matching YouTube video was found.");

        await reply(`🎵 Found: ${found.title}\n⏳ Downloading audio...`);

        return await sendYoutubeAudio(found.videoId, found.title);
      }

      // TIKTOK
      if (sub === "tiktok") {
        if (!input) return reply("Usage: .download tiktok <public TikTok link>");
        if (!validHttpUrl(input)) return reply("Invalid TikTok URL.");

        await reply("⏳ Requesting TikTok media...");

        const response = await fetchJson(
          `https://www.tikwm.com/api/?url=${encodeURIComponent(input)}`,
          35000
        );

        const data = response?.data;
        const mediaUrl = data?.play || data?.wmplay;

        if (!mediaUrl) {
          throw new Error(
            response?.msg || "TikTok did not return a downloadable video."
          );
        }

        const result = await fetchBuffer(mediaUrl);

        return sendVideo(
          result.buffer,
          `🎵 TikTok\n${data.title || ""}`
        );
      }

      // TWITTER / X
      if (sub === "twitter" || sub === "x") {
        if (!input) return reply("Usage: .download twitter <post link>");

        let postId;
        try {
          postId = new URL(input).pathname.match(/status\/(\d+)/)?.[1];
        } catch {}

        if (!postId) return reply("Invalid X/Twitter post link.");

        await reply("⏳ Getting X/Twitter media...");

        const data = await fetchJson(
          `https://api.vxtwitter.com/Twitter/status/${postId}`,
          30000
        );

        const media = data?.media_extended?.find(item =>
          item?.url && ["video", "image", "gif"].includes(item.type)
        );

        if (!media?.url) {
          throw new Error("This post has no downloadable public media.");
        }

        const result = await fetchBuffer(media.url);

        if (media.type === "video" || media.type === "gif") {
          return sendVideo(result.buffer, "🐦 X / Twitter");
        }

        return sendImage(result.buffer, "🐦 X / Twitter");
      }

      // IMAGE AND WALLPAPER SEARCH
      if (sub === "image" || sub === "wallpaper") {
        if (!input) {
          return reply(`Usage: .download ${sub} <search words>`);
        }

        await reply("🔎 Searching Wikimedia Commons for real images...");

        const search = await fetchJson(
          "https://commons.wikimedia.org/w/api.php?" +
          new URLSearchParams({
            action: "query",
            generator: "search",
            gsrsearch: input,
            gsrnamespace: "6",
            gsrlimit: "10",
            prop: "imageinfo",
            iiprop: "url|mime",
            iiurlwidth: sub === "wallpaper" ? "1200" : "1000",
            format: "json"
          }).toString(),
          30000
        );

        const pages = Object.values(search?.query?.pages || {});
        const page = pages.find(p =>
          p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url
        );

        if (!page) throw new Error("No matching image was found.");

        const imageUrl =
          page.imageinfo[0].thumburl || page.imageinfo[0].url;

        const result = await fetchBuffer(imageUrl);

        return sendImage(
          result.buffer,
          `🖼️ ${page.title.replace(/^File:/, "")}`
        );
      }

      // MEME
      if (sub === "meme") {
        await reply("⏳ Getting a real meme...");

        const data = await fetchJson("https://meme-api.com/gimme", 20000);
        if (!data?.url) throw new Error("Meme provider returned no image.");

        const result = await fetchBuffer(data.url);

        if (!result.mime.startsWith("image/")) {
          throw new Error("Meme provider did not return an image.");
        }

        return sendImage(result.buffer, data.title || "😂 Meme");
      }

      // GIF SEARCH
      if (sub === "gif") {
        if (!input) return reply("Usage: .download gif <search words>");

        await reply("🔎 Searching for an actual GIF...");

        const search = await fetchJson(
          "https://commons.wikimedia.org/w/api.php?" +
          new URLSearchParams({
            action: "query",
            generator: "search",
            gsrsearch: `${input} filetype:gif`,
            gsrnamespace: "6",
            gsrlimit: "10",
            prop: "imageinfo",
            iiprop: "url|mime",
            format: "json"
          }).toString(),
          30000
        );

        const pages = Object.values(search?.query?.pages || {});
        const page = pages.find(p =>
          p.imageinfo?.[0]?.mime === "image/gif" &&
          p.imageinfo?.[0]?.url
        );

        if (!page) throw new Error("No matching GIF was found.");

        const result = await fetchBuffer(page.imageinfo[0].url);

        if (result.mime !== "image/gif") {
          throw new Error("The returned file is not a GIF.");
        }

        return sock.sendMessage(
          from,
          {
            video: result.buffer,
            mimetype: "image/gif",
            gifPlayback: true,
            caption: `🎞️ ${page.title.replace(/^File:/, "")}`
          },
          quoted
        );
      }

      // STICKER FROM DIRECT IMAGE URL
      if (sub === "sticker") {
        if (!input) {
          return reply("Usage: .download sticker <direct image URL>");
        }

        if (!validHttpUrl(input)) return reply("Invalid image URL.");

        await reply("⏳ Converting image to WebP sticker...");

        const converted =
          "https://wsrv.nl/?" +
          new URLSearchParams({
            url: input,
            w: "512",
            h: "512",
            fit: "contain",
            output: "webp"
          }).toString();

        const result = await fetchBuffer(converted);

        if (result.mime !== "image/webp") {
          throw new Error("Image converter did not return a WebP file.");
        }

        return sock.sendMessage(
          from,
          { sticker: result.buffer },
          quoted
        );
      }

      // PINTEREST DIRECT IMAGE
      if (sub === "pinterest") {
        if (!input) {
          return reply("Usage: .download pinterest <direct image URL>");
        }

        const result = await fetchBuffer(input);

        if (!result.mime.startsWith("image/")) {
          throw new Error("That URL did not return an image.");
        }

        return sendImage(result.buffer, "📌 Pinterest image");
      }

      // YOUTUBE THUMBNAIL
      if (sub === "thumbnail") {
        if (!input) {
          return reply("Usage: .download thumbnail <YouTube link>");
        }

        const id = getYoutubeId(input);
        if (!id) return reply("Invalid YouTube link.");

        const urls = [
          `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
          `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
        ];

        let result;

        for (const imageUrl of urls) {
          try {
            result = await fetchBuffer(imageUrl);
            if (result.mime.startsWith("image/")) break;
            result = null;
          } catch {
            result = null;
          }
        }

        if (!result) throw new Error("YouTube thumbnail is unavailable.");

        return sendImage(result.buffer, "🖼️ YouTube thumbnail");
      }

      // QR CODE
      if (sub === "qr") {
        if (!input) return reply("Usage: .download qr <text>");

        const qrUrl =
          "https://api.qrserver.com/v1/create-qr-code/?" +
          new URLSearchParams({
            size: "500x500",
            data: input
          }).toString();

        const result = await fetchBuffer(qrUrl);

        if (!result.mime.startsWith("image/")) {
          throw new Error("QR provider did not return an image.");
        }

        return sendImage(result.buffer, `QR code: ${input}`);
      }

      // DIRECT FILE DOWNLOAD
      if (sub === "file") {
        if (!input) return reply("Usage: .download file <direct file URL>");
        if (!validHttpUrl(input)) return reply("Invalid file URL.");

        await reply("⏳ Downloading file...");

        const result = await fetchBuffer(input);
        const filename = getDirectFilename(input);

        return sock.sendMessage(
          from,
          {
            document: result.buffer,
            mimetype: result.mime,
            fileName: filename
          },
          quoted
        );
      }

      // Explicitly unsupported rather than pretending to download.
      if (["instagram", "facebook", "soundcloud", "spotify"].includes(sub)) {
        return reply(
          `❌ ${sub} is not enabled in this no-key build.\n` +
          "I will not return a random file or an unrelated search result as a download."
        );
      }

      return reply(`❌ Unknown download command.\n\n${menu}`);

    } catch (error) {
      console.error("[FACELESS DOWNLOAD]", error?.stack || error);

      const message = String(error?.message || "Unknown error")
        .replace(/https?:\/\/\S+/g, "[provider URL]")
        .slice(0, 350);

      return reply(`❌ Download failed: ${message}`);
    }
  }
};
