
"use strict";

// Commands/download.js
// FACELESS X MD - MEDIA DOWNLOADER

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const ytdlp = require("yt-dlp-exec");
const yts = require("yt-search");
const { spawn } = require("child_process");

const MAX_FILE = 64 * 1024 * 1024;

const HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36"
};

const client = axios.create({
    timeout: 60000,
    headers: HEADERS,
    maxContentLength: MAX_FILE,
    maxBodyLength: MAX_FILE
});

let FFMPEG = "ffmpeg";

try {
    const binary = require("ffmpeg-static");
    if (binary && fs.existsSync(binary)) {
        FFMPEG = binary;
        try {
            fs.chmodSync(binary, 0o755);
        } catch {}
    }
} catch {}

function validHttpUrl(value) {
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol);
    } catch {
        return false;
    }
}

function safeFilename(value, fallback = "download") {
    return String(value || fallback)
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "_")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 90) || fallback;
}

function formatDuration(seconds) {
    seconds = Number(seconds || 0);

    if (!seconds) return "Unknown";

    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;

    return h
        ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
        : `${m}:${String(s).padStart(2, "0")}`;
}

function formatViews(value) {
    const n = Number(value || 0);

    if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";

    return String(n);
}

function getYoutubeId(input) {
    try {
        const url = new URL(input);
        let id;

        if (url.hostname.includes("youtu.be")) {
            id = url.pathname.split("/").filter(Boolean)[0];
        } else {
            id = url.searchParams.get("v") ||
                url.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/)?.[1];
        }

        return /^[A-Za-z0-9_-]{11}$/.test(id || "") ? id : null;
    } catch {
        return null;
    }
}

async function fetchBuffer(url) {
    if (!validHttpUrl(url)) {
        throw new Error("Invalid download URL.");
    }

    const response = await client.get(url, {
        responseType: "arraybuffer",
        validateStatus: status => status === 200
    });

    const buffer = Buffer.from(response.data);

    if (!buffer.length) throw new Error("Empty download.");
    if (buffer.length > MAX_FILE) throw new Error("File exceeds 64MB.");

    return {
        buffer,
        mime: String(response.headers["content-type"] || "application/octet-stream")
            .split(";")[0]
    };
}

async function fetchJson(url) {
    const response = await client.get(url, {
        headers: { Accept: "application/json" }
    });

    return response.data;
}

async function getYoutubeInfo(id) {
    try {
        const result = await yts({ videoId: id });

        const video = result?.videos?.[0] ||
            (result?.title ? result : null);

        if (video?.title) {
            return {
                title: video.title,
                author: video.author?.name || "Unknown",
                duration: formatDuration(video.seconds),
                views: formatViews(video.views),
                thumbnail: video.thumbnail ||
                    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
                url: `https://youtube.com/watch?v=${id}`
            };
        }
    } catch (error) {
        console.log("[YOUTUBE INFO]", error.message);
    }

    return {
        title: "YouTube Video",
        author: "Unknown",
        duration: "Unknown",
        views: "Unknown",
        thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        url: `https://youtube.com/watch?v=${id}`
    };
}

// Actual yt-dlp download.
// Uses a unique directory and discovers the final file,
// including files whose extension changes after merging.

async function downloadYtdlp(url, audio = false) {
    if (!validHttpUrl(url)) {
        throw new Error("Invalid media URL.");
    }

    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), "faceless-dl-")
    );

    const prefix = path.join(directory, "media");

    try {
        const options = {
            output: `${prefix}.%(ext)s`,
            noPlaylist: true,
            quiet: true,
            noWarnings: true,
            retries: 3,
            fragmentRetries: 3,
            socketTimeout: 30,
            format: audio
                ? "bestaudio[ext=m4a]/bestaudio/best"
                : "best[height<=720][ext=mp4]/best[height<=720]/best",
            noProgress: true
        };

        await ytdlp(url, options);

        const files = fs.readdirSync(directory)
            .filter(file => file.startsWith("media."))
            .filter(file => !file.endsWith(".part"));

        if (!files.length) {
            throw new Error("yt-dlp finished without producing a file.");
        }

        const file = path.join(directory, files[0]);
        const buffer = fs.readFileSync(file);

        if (buffer.length < 1000) {
            throw new Error("Downloaded media is empty or incomplete.");
        }

        if (buffer.length > MAX_FILE) {
            throw new Error("Downloaded file exceeds WhatsApp's 64MB limit.");
        }

        const ext = path.extname(file).toLowerCase();

        return {
            buffer,
            ext,
            mime: audio
                ? ext === ".mp3" ? "audio/mpeg" : "audio/mp4"
                : ext === ".webm" ? "video/webm" : "video/mp4"
        };

    } finally {
        try {
            fs.rmSync(directory, {
                recursive: true,
                force: true
            });
        } catch {}
    }
}

async function getSong(query) {
    const result = await yts(query);
    const video = result?.videos?.[0];

    if (!video) throw new Error("No matching song found.");

    return video;
}

async function sendDetails(sock, from, m, info, type) {
    const caption =
        `📥 *DOWNLOAD DETAILS*\n\n` +
        `🎬 *Title:* ${info.title}\n` +
        `👤 *Channel:* ${info.author}\n` +
        `⏱️ *Duration:* ${info.duration}\n` +
        `👁️ *Views:* ${info.views}\n` +
        `🎧 *Type:* ${type}\n` +
        `🔗 *Link:* ${info.url}\n\n` +
        `© FACELESS X MD`;

    try {
        const { buffer } = await fetchBuffer(info.thumbnail);

        await sock.sendMessage(
            from,
            { image: buffer, caption },
            { quoted: m }
        );
    } catch {
        await sock.sendMessage(
            from,
            { text: caption },
            { quoted: m }
        );
    }
}

async function sendYoutube(sock, from, m, url, audio) {
    const id = getYoutubeId(url);

    if (!id) throw new Error("Invalid YouTube link.");

    const info = await getYoutubeInfo(id);

    await sendDetails(
        sock,
        from,
        m,
        info,
        audio ? "Audio" : "Video"
    );

    await sock.sendMessage(
        from,
        { text: "⏳ Downloading media. Please wait..." },
        { quoted: m }
    );

    const result = await downloadYtdlp(url, audio);

    if (audio) {
        return sock.sendMessage(
            from,
            {
                audio: result.buffer,
                mimetype: result.mime,
                fileName: `${safeFilename(info.title)}${result.ext}`,
                ptt: false
            },
            { quoted: m }
        );
    }

    return sock.sendMessage(
        from,
        {
            video: result.buffer,
            mimetype: result.mime,
            caption:
                `📥 *${info.title}*\n` +
                `👤 ${info.author}\n` +
                `⏱️ ${info.duration}\n\n` +
                "© FACELESS X MD"
        },
        { quoted: m }
    );
}

async function sendImage(sock, from, m, url, caption) {
    const { buffer, mime } = await fetchBuffer(url);

    if (!mime.startsWith("image/")) {
        throw new Error("URL did not return an image.");
    }

    return sock.sendMessage(
        from,
        { image: buffer, caption },
        { quoted: m }
    );
}

async function runFFmpeg(args) {
    return new Promise((resolve, reject) => {
        const process = spawn(
            FFMPEG,
            args,
            { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] }
        );

        let error = "";

        const timer = setTimeout(() => {
            process.kill("SIGKILL");
            reject(new Error("FFmpeg timeout."));
        }, 90000);

        process.stderr.on("data", data => {
            error += data.toString();
            if (error.length > 5000) error = error.slice(-5000);
        });

        process.on("error", err => {
            clearTimeout(timer);
            reject(err);
        });

        process.on("close", code => {
            clearTimeout(timer);

            if (code === 0) resolve();
            else reject(new Error(error.slice(-500) || `FFmpeg exited ${code}`));
        });
    });
}

module.exports = {
    name: "download",

    aliases: ["dl", "down", "get"],

    desc: "Download media",
    category: "Download",
    ownerOnly: false,

    execute: async (a, b, c) => {
        let sock, m, args, from, reply;

        if (a?.sock) {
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
            throw new Error("Missing WhatsApp chat context.");
        }

        if (!reply) {
            reply = text =>
                sock.sendMessage(
                    from,
                    { text: String(text) },
                    { quoted: m }
                );
        }

        args = Array.isArray(args)
            ? args.map(String)
            : String(args || "").split(/\s+/);

        const sub = (args[0] || "help").toLowerCase();
        const input = args.slice(1).join(" ").trim();

        const menu =
            "📥 *FACELESS DOWNLOAD*\n\n" +
            "*YOUTUBE*\n" +
            "• .download youtube <link>\n" +
            "• .download ytaudio <link>\n" +
            "• .download song <name>\n" +
            "• .download thumbnail <link>\n\n" +
            "*SOCIAL MEDIA*\n" +
            "• .download tiktok <link>\n" +
            "• .download instagram <link>\n" +
            "• .download facebook <link>\n" +
            "• .download twitter <link>\n\n" +
            "*OTHER*\n" +
            "• .download image <search>\n" +
            "• .download meme\n" +
            "• .download sticker <image URL>\n" +
            "• .download gif <search>\n" +
            "• .download qr <text>\n" +
            "• .download file <URL>\n\n" +
            "© FACELESS TECH";

        try {
            if (["help", "menu", "list"].includes(sub)) {
                return reply(menu);
            }

            if (["youtube", "ytvideo", "video"].includes(sub)) {
                if (!input) return reply("Usage: .download youtube <link>");
                return await sendYoutube(sock, from, m, input, false);
            }

            if (["ytaudio", "audio"].includes(sub)) {
                if (!input) return reply("Usage: .download ytaudio <link>");
                return await sendYoutube(sock, from, m, input, true);
            }

            if (sub === "song") {
                if (!input) return reply("Usage: .download song <song name>");

                await reply("🔎 Searching for your song...");

                const video = await getSong(input);

                return await sendYoutube(
                    sock,
                    from,
                    m,
                    video.url,
                    true
                );
            }

            if (["tiktok", "instagram", "facebook", "fb", "ig", "twitter", "x"].includes(sub)) {
                if (!input || !validHttpUrl(input)) {
                    return reply(`Usage: .download ${sub} <public URL>`);
                }

                await reply("⏳ Downloading public media...");

                const result = await downloadYtdlp(input, false);

                return sock.sendMessage(
                    from,
                    {
                        video: result.buffer,
                        mimetype: result.mime,
                        caption: `📥 ${sub.toUpperCase()}\n\n© FACELESS X MD`
                    },
                    { quoted: m }
                );
            }

            if (sub === "thumbnail") {
                if (!input) return reply("Usage: .download thumbnail <YouTube link>");

                const id = getYoutubeId(input);

                if (!id) return reply("Invalid YouTube link.");

                for (const url of [
                    `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
                    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
                ]) {
                    try {
                        return await sendImage(
                            sock,
                            from,
                            m,
                            url,
                            "🖼️ YouTube Thumbnail"
                        );
                    } catch {}
                }

                throw new Error("Thumbnail unavailable.");
            }

            if (sub === "image" || sub === "wallpaper") {
                if (!input) return reply(`Usage: .download ${sub} <search>`);

                await reply("🔎 Searching Wikimedia Commons...");

                const url =
                    "https://commons.wikimedia.org/w/api.php?" +
                    new URLSearchParams({
                        action: "query",
                        generator: "search",
                        gsrsearch: input,
                        gsrnamespace: "6",
                        gsrlimit: "10",
                        prop: "imageinfo",
                        iiprop: "url|mime",
                        iiurlwidth: "1000",
                        format: "json"
                    });

                const data = await fetchJson(url);
                const pages = Object.values(data?.query?.pages || {});

                const page = pages.find(item =>
                    item.imageinfo?.[0]?.thumburl ||
                    item.imageinfo?.[0]?.url
                );

                if (!page) throw new Error("No image found.");

                return await sendImage(
                    sock,
                    from,
                    m,
                    page.imageinfo[0].thumburl || page.imageinfo[0].url,
                    `🖼️ ${page.title.replace(/^File:/, "")}`
                );
            }

            if (sub === "meme") {
                const data = await fetchJson("https://meme-api.com/gimme");

                if (!data?.url) throw new Error("Meme unavailable.");

                return await sendImage(
                    sock,
                    from,
                    m,
                    data.url,
                    data.title || "😂 Meme"
                );
            }

            if (sub === "sticker") {
                if (!input) return reply("Usage: .download sticker <image URL>");

                if (FFMPEG === "ffmpeg") {
                    throw new Error("Install ffmpeg-static or configure FFmpeg.");
                }

                await reply("⏳ Creating sticker...");

                const { buffer } = await fetchBuffer(input);

                const directory = fs.mkdtempSync(
                    path.join(os.tmpdir(), "faceless-sticker-")
                );

                const source = path.join(directory, "input");
                const output = path.join(directory, "sticker.webp");

                try {
                    fs.writeFileSync(source, buffer);

                    await runFFmpeg([
                        "-y",
                        "-i", source,
                        "-frames:v", "1",
                        "-vf",
                        "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba",
                        "-c:v", "libwebp",
                        "-quality", "85",
                        output
                    ]);

                    const webp = fs.readFileSync(output);

                    if (
                        webp.toString("ascii", 0, 4) !== "RIFF" ||
                        webp.toString("ascii", 8, 12) !== "WEBP"
                    ) {
                        throw new Error("Invalid WebP output.");
                    }

                    return await sock.sendMessage(
                        from,
                        { sticker: webp },
                        { quoted: m }
                    );

                } finally {
                    fs.rmSync(directory, {
                        recursive: true,
                        force: true
                    });
                }
            }

            if (sub === "pinterest") {
                if (!input) return reply("Usage: .download pinterest <direct image URL>");

                return await sendImage(
                    sock,
                    from,
                    m,
                    input,
                    "📌 Pinterest"
                );
            }

            if (sub === "qr") {
                if (!input) return reply("Usage: .download qr <text>");

                const url =
                    "https://api.qrserver.com/v1/create-qr-code/?" +
                    new URLSearchParams({
                        size: "500x500",
                        data: input
                    });

                return await sendImage(
                    sock,
                    from,
                    m,
                    url,
                    `QR Code: ${input}`
                );
            }

            if (sub === "file") {
                if (!input || !validHttpUrl(input)) {
                    return reply("Usage: .download file <direct URL>");
                }

                const { buffer, mime } = await fetchBuffer(input);

                const name = safeFilename(
                    path.basename(new URL(input).pathname),
                    "download"
                );

                return sock.sendMessage(
                    from,
                    {
                        document: buffer,
                        mimetype: mime,
                        fileName: name
                    },
                    { quoted: m }
                );
            }

            if (sub === "gif") {
                if (!input) return reply("Usage: .download gif <search>");

                const url =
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
                    });

                const data = await fetchJson(url);

                const page = Object.values(data?.query?.pages || {})
                    .find(item => item.imageinfo?.[0]?.mime === "image/gif");

                if (!page) throw new Error("No GIF found.");

                const { buffer } = await fetchBuffer(
                    page.imageinfo[0].url
                );

                return sock.sendMessage(
                    from,
                    {
                        video: buffer,
                        mimetype: "image/gif",
                      gifPlayback: true,
                        caption: "🎞️ FACELESS X MD"
                    },
                    { quoted: m }
                );
            }

            return reply(`❌ Unknown command.\n\n${menu}`);

        } catch (error) {
            console.error(
                "[FACELESS DOWNLOAD ERROR]",
                error?.stack || error
            );

            return reply(
                "❌ *DOWNLOAD FAILED*\n\n" +
                `Reason: ${String(error?.message || "Unknown error").slice(0, 350)}`
            );
        }
    }
};
