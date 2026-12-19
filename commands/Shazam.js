
/**
 * FACELESS TECH - SHAZAM MUSIC FINDER
 * File: Commands/shazam.js
 *
 * Existing dependencies:
 *   axios
 *   @whiskeysockets/baileys
 *
 * No additional npm packages.
 * No API key.
 *
 * Note:
 * Public recognition providers are unofficial and may become
 * unavailable. This is not an official Shazam SDK.
 */

const axios = require("axios");
const {
  downloadMediaMessage
} = require("@whiskeysockets/baileys");

const MAX_MEDIA_SIZE = 25 * 1024 * 1024;
const MAX_DOWNLOAD_SIZE = 85 * 1024 * 1024;

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
  "Accept": "*/*"
};

const INV_HOSTS = [
  "https://inv.nadeko.net",
  "https://invidious.0011.lt"
];

function cleanName(value) {
  return String(value || "Unknown")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

function getMessageContent(message) {
  let current = message;

  while (current) {
    if (current.ephemeralMessage?.message) {
      current = current.ephemeralMessage.message;
      continue;
    }

    if (current.viewOnceMessage?.message) {
      current = current.viewOnceMessage.message;
      continue;
    }

    if (current.viewOnceMessageV2?.message) {
      current = current.viewOnceMessageV2.message;
      continue;
    }

    if (current.documentWithCaptionMessage?.message) {
      current = current.documentWithCaptionMessage.message;
      continue;
    }

    break;
  }

  return current || {};
}

function getContext(m) {
  const message = getMessageContent(m?.message);

  for (const type of Object.keys(message)) {
    const context = message[type]?.contextInfo;
    if (context) return context;
  }

  return {};
}

function getMediaType(message) {
  if (message.audioMessage) return "audio";
  if (message.videoMessage) return "video";
  if (message.documentMessage) {
    const mime = message.documentMessage.mimetype || "";

    if (mime.startsWith("audio/")) return "audio";
    if (mime.startsWith("video/")) return "video";
  }

  if (message.stickerMessage) return "sticker";

  return null;
}

async function getMedia(sock, m, from) {
  const current = getMessageContent(m?.message);
  const currentType = getMediaType(current);

  let target = null;
  let type = null;

  if (currentType) {
    target = m;
    type = currentType;
  } else {
    const context = getContext(m);
    const quoted = getMessageContent(context.quotedMessage);

    const quotedType = getMediaType(quoted);

    if (!quotedType) return null;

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

    type = quotedType;
  }

  if (!target || !target.key?.id) {
    if (target === m) {
      // Current message already has its original key.
    } else {
      throw new Error("Quoted media message information is missing.");
    }
  }

  const buffer = await downloadMediaMessage(
    target,
    "buffer",
    {},
    {
      logger: sock.logger || {
        level: "silent",
        child: () => ({
          level: "silent"
        })
      },
      reuploadRequest: sock.updateMediaMessage
        ? sock.updateMediaMessage.bind(sock)
        : undefined
    }
  );

  const data = Buffer.from(buffer);

  if (!data.length) {
    throw new Error("Downloaded media is empty.");
  }

  if (data.length > MAX_MEDIA_SIZE) {
    throw new Error("Media is too large. Maximum size is 25 MB.");
  }

  return {
    buffer: data,
    type
  };
}

async function fetchBuffer(url, timeout = 60000) {
  const response = await axios.get(url, {
    responseType: "arraybuffer",
    timeout,
    maxContentLength: MAX_DOWNLOAD_SIZE,
    maxBodyLength: MAX_DOWNLOAD_SIZE,
    headers: HEADERS
  });

  return Buffer.from(response.data);
}

async function fetchJSON(url, timeout = 25000) {
  const response = await axios.get(url, {
    timeout,
    headers: HEADERS,
    maxContentLength: 10 * 1024 * 1024
  });

  return response.data;
}

/**
 * Upload to Catbox using Node's built-in FormData.
 * No additional npm package required on Node 20+.
 */
async function uploadCatbox(buffer, filename) {
  if (typeof FormData === "undefined" ||
      typeof Blob === "undefined") {
    throw new Error("Node 20 or newer is required for media upload.");
  }

  const form = new FormData();

  form.append("reqtype", "fileupload");
  form.append(
    "fileToUpload",
    new Blob([buffer]),
    filename
  );

  const response = await fetch(
    "https://catbox.moe/user/api.php",
    {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(90000),
      headers: {
        "User-Agent": HEADERS["User-Agent"]
      }
    }
  );

  if (!response.ok) {
    throw new Error(`Catbox upload failed: HTTP ${response.status}`);
  }

  const result = (await response.text()).trim();

  if (!/^https:\/\/files\.catbox\.moe\//i.test(result)) {
    throw new Error("Catbox did not return a valid media URL.");
  }

  return result;
}

/**
 * Extract recognition data from different API response formats.
 */
function extractSong(data) {
  if (!data) return null;

  const candidates = [
    data,
    data.result,
    data.data,
    data.track,
    data.song,
    data.result?.track,
    data.data?.track,
    data.data?.result,
    data.result?.data
  ].filter(Boolean);

  for (const item of candidates) {
    const track = item.track || item;

    const title =
      track.title ||
      track.song ||
      track.name ||
      track.trackName;

    const artist =
      track.artist ||
      track.author ||
      track.subtitle ||
      track.artistName ||
      track.artists?.[0]?.name ||
      track.subtitle?.text ||
      "";

    if (!title || typeof title !== "string") continue;

    const images = track.images || track.image || {};

    const cover =
      track.cover ||
      track.thumbnail ||
      track.picture ||
      images.coverart ||
      images.background ||
      images.large ||
      (typeof images === "string" ? images : null);

    return {
      title: title.trim(),
      artist: typeof artist === "string"
        ? artist.trim()
        : "",
      cover: typeof cover === "string" ? cover : null,
      album: track.album?.title || track.album || "",
      url: track.url || track.share?.href || null
    };
  }

  return null;
}

/**
 * Free public recognition endpoints.
 * These are third-party services, not guaranteed uptime services.
 */
async function recognizeSong(mediaUrl) {
  const providers = [
    {
      name: "Vreden",
      url: `https://api.vreden.my.id/api/shazam?url=${encodeURIComponent(mediaUrl)}`
    },
    {
      name: "DavidCyrilTech",
      url: `https://api.davidcyriltech.my.id/shazam?url=${encodeURIComponent(mediaUrl)}`
    },
    {
      name: "NekoLabs",
      url: `https://api.nekolabs.my.id/downloader/shazam?url=${encodeURIComponent(mediaUrl)}`
    }
  ];

  const failures = [];

  for (const provider of providers) {
    try {
      const result = await fetchJSON(provider.url, 30000);
      const song = extractSong(result);

      if (song) {
        console.log(`[FACELESS SHAZAM] Recognized by ${provider.name}`);

        return song;
      }

      failures.push(`${provider.name}: no recognition result`);
    } catch (error) {
      failures.push(`${provider.name}: ${error.message}`);
      console.log(
        `[FACELESS SHAZAM] ${provider.name} failed: ${error.message}`
      );
    }
  }

  console.log("[FACELESS SHAZAM] Providers unavailable:", failures);

  return null;
}

/**
 * Invidious search is for finding a matching video.
 * It is not the song-recognition engine.
 */
async function searchVideo(query) {
  for (const host of INV_HOSTS) {
    try {
      const result = await fetchJSON(
        `${host}/api/v1/search?q=${encodeURIComponent(query)}&type=video`,
        25000
      );

      if (!Array.isArray(result)) continue;

      const video = result.find(item =>
        item.videoId &&
        item.type === "video"
      );

      if (video) {
        return {
          ...video,
          host
        };
      }
    } catch (error) {
      console.log("[FACELESS VIDEO SEARCH]", host, error.message);
    }
  }

  return null;
}

async function getVideoInfo(video) {
  const hosts = [
    video.host,
    ...INV_HOSTS.filter(host => host !== video.host)
  ];

  for (const host of hosts) {
    try {
      const info = await fetchJSON(
        `${host}/api/v1/videos/${encodeURIComponent(video.videoId)}`,
        30000
      );

      if (info) return info;
    } catch (error) {
      console.log("[FACELESS VIDEO INFO]", error.message);
    }
  }

  return null;
}

function getAudioFormat(info) {
  const formats = [
    ...(info?.adaptiveFormats || []),
    ...(info?.formatStreams || [])
  ];

  return formats
    .filter(format =>
      format.url &&
      String(format.type || format.mimeType || "").startsWith("audio/")
    )
    .sort((a, b) =>
      Number(b.bitrate || 0) - Number(a.bitrate || 0)
    )[0] || null;
}

function getVideoFormat(info) {
  const formats = [
    ...(info?.formatStreams || [])
  ];

  return formats
    .filter(format =>
      format.url &&
      String(format.type || format.mimeType || "").includes("video/mp4")
    )
    .sort((a, b) =>
      parseInt(b.qualityLabel || "0", 10) -
      parseInt(a.qualityLabel || "0", 10)
    )[0] || null;
}

function getMime(format, fallback) {
  const mime = String(
    format?.type || format?.mimeType || fallback
  );

  return mime.split(";")[0];
}

function getExtension(mime) {
  if (mime.includes("mp4")) return "mp4";
  if (mime.includes("mpeg")) return "mp3";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("opus")) return "opus";
  if (mime.includes("webm")) return "webm";
  if (mime.includes("mp4a") || mime.includes("m4a")) return "m4a";

  return "bin";
}

async function sendSong(sock, from, m, song) {
  const fullName = `${song.title} ${song.artist}`.trim();

  await sock.sendMessage(
    from,
    {
      text:
        `🎵 *SONG IDENTIFIED*\n\n` +
        `🎶 Title: *${song.title}*\n` +
        `👤 Artist: *${song.artist || "Unknown"}*\n` +
        (song.album ? `💿 Album: *${song.album}*\n` : "") +
        (song.url ? `🔗 Shazam: ${song.url}\n` : "")
    },
    { quoted: m }
  );

  if (song.cover) {
    try {
      const cover = await fetchBuffer(song.cover, 30000);

      await sock.sendMessage(
        from,
        {
          image: cover,
          caption: `🎧 ${song.title}\n👤 ${song.artist || "Unknown"}`
        },
        { quoted: m }
      );
    } catch (error) {
      console.log("[FACELESS COVER]", error.message);
    }
  }

  const found = await searchVideo(fullName);

  if (!found) {
    return sock.sendMessage(
      from,
      {
        text: "⚠️ Song identified, but no downloadable video source was found."
      },
      { quoted: m }
    );
  }

  const info = await getVideoInfo(found);

  if (!info) {
    return sock.sendMessage(
      from,
      {
        text: "⚠️ Song identified, but the video source is unavailable."
      },
      { quoted: m }
    );
  }

  let audioSent = false;
  let videoSent = false;

  const audioFormat = getAudioFormat(info);
  const videoFormat = getVideoFormat(info);

  if (audioFormat?.url) {
    try {
      const audio = await fetchBuffer(audioFormat.url);

      if (audio.length > 1000 && audio.length < MAX_DOWNLOAD_SIZE) {
        const mime = getMime(audioFormat, "audio/mp4");
        const extension = getExtension(mime);

        await sock.sendMessage(
          from,
          {
            audio,
            mimetype: mime,
            fileName: `${cleanName(song.title)}.${extension}`
          },
          { quoted: m }
        );

        audioSent = true;
      }
    } catch (error) {
      console.log("[FACELESS AUDIO DOWNLOAD]", error.message);
    }
  }

  if (videoFormat?.url) {
    try {
      const video = await fetchBuffer(videoFormat.url);

      if (video.length > 1000 && video.length < MAX_DOWNLOAD_SIZE) {
        await sock.sendMessage(
          from,
          {
            video,
            mimetype: "video/mp4",
            caption:
              `🎬 *${song.title}*\n` +
              `👤 ${song.artist || "Unknown"}`
          },
          { quoted: m }
        );

        videoSent = true;
      }
    } catch (error) {
      console.log("[FACELESS VIDEO DOWNLOAD]", error.message);
    }
  }

  if (!audioSent && !videoSent) {
    return sock.sendMessage(
      from,
      {
        text:
          "⚠️ Song identified successfully, but the source did not provide a downloadable audio or video stream."
      },
      { quoted: m }
    );
  }

  return sock.sendMessage(
    from,
    {
      text:
        `✅ *FINISHED*\n\n` +
        `🎵 ${song.title}\n` +
        `👤 ${song.artist || "Unknown"}\n\n` +
        `Audio: ${audioSent ? "Sent" : "Unavailable"}\n` +
        `MP4: ${videoSent ? "Sent" : "Unavailable"}`
    },
    { quoted: m }
  );
}

module.exports = {
  name: "shazam",
  aliases: [
    "findsong",
    "whatsong",
    "musicfind"
  ],

  desc: "Identify music from audio or video",
  category: "Music",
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
      reply = async text => {
        return sock.sendMessage(
          from,
          { text },
          { quoted: m }
        );
      };
    }

    const query = args.join(" ").trim();
    const message = getMessageContent(m.message);
    const context = getContext(m);

    try {
      // Text search mode
      if (query && !context.quotedMessage &&
          !getMediaType(message)) {

        await reply(`🔎 Searching for: ${query}`);

        const found = await searchVideo(query);

        if (!found) {
          return reply("❌ No matching song source found.");
        }

        const info = await getVideoInfo(found);

        if (!info) {
          return reply("❌ Could not retrieve the song source.");
        }

        const title = found.title || query;
        const artist = found.author || "Unknown";

        return sendSong(
          sock,
          from,
          m,
          {
            title,
            artist,
            cover: found.videoThumbnails?.[0]?.url || null
          }
        );
      }

      // Audio/video recognition mode
      const type = getMediaType(message);

      if (type === "sticker") {
        return reply(
          "❌ Stickers do not contain playable audio.\n\n" +
          "Reply to an audio, voice note or video instead."
        );
      }

      await reply("🎧 Downloading media for music recognition...");

      const media = await getMedia(sock, m, from);

      if (!media) {
        return reply(
          "❌ Send or reply to an audio, voice note or video with .shazam\n\n" +
          "You can also search by name:\n" +
          ".shazam Asake"
        );
      }

      if (media.type === "sticker") {
        return reply("❌ A sticker cannot be used for audio recognition.");
      }

      await reply("⏳ Uploading audio for recognition...");

      const extension = media.type === "video"
        ? "mp4"
        : "audio";

      const mediaUrl = await uploadCatbox(
        media.buffer,
        `faceless-shazam.${extension}`
      );

      await reply("🎧 Listening... Identifying the song.");

      const song = await recognizeSong(mediaUrl);

      if (!song) {
        return reply(
          "❌ *Song not identified.*\n\n" +
          "The free recognition providers did not return a match.\n\n" +
          "Try a clearer recording with the music louder, or use:\n" +
          ".shazam Song Name"
        );
      }

      return await sendSong(sock, from, m, song);

    } catch (error) {
      console.error("[FACELESS SHAZAM ERROR]", error);

      return reply(
        `❌ *Shazam error*\n\n${error.message}\n\n` +
        "Try again with a shorter audio/video clip."
      );
    }
  }
};
