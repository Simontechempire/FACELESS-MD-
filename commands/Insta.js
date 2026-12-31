
"use strict";
// Commands/download/instagram.js
// FACELESS X MD - INSTAGRAM DOWNLOADER
// Supports public Reels, videos, images and carousels.

const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");
const ytdlp = require("yt-dlp-exec");

const HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    "Accept": "*/*"
};

const MAX_FILE_SIZE = 64 * 1024 * 1024;
const MIN_FILE_SIZE = 5000;

function validInstagramLink(link) {
    try {
        const u = new URL(link);
        return (
            ["instagram.com", "www.instagram.com", "m.instagram.com"].includes(u.hostname.toLowerCase()) &&
            /^\/(p|reel|reels|tv)\/[A-Za-z0-9_-]+\/?/i.test(u.pathname)
        );
    } catch {
        return false;
    }
}

function cleanUrl(value) {
    if (typeof value !== "string") return null;

    value = value.trim();

    if (!/^https?:\/\//i.test(value)) return null;
    if (/instagram\.com\/(p|reel|reels|tv)\//i.test(value)) return null;

    return value;
}

function getExtension(url, contentType = "") {
    const type = contentType.toLowerCase();

    if (type.includes("video/")) return "video";
    if (type.includes("image/")) return "image";

    const pathname = (() => {
        try {
            return new URL(url).pathname.toLowerCase();
        } catch {
            return "";
        }
    })();

    if (/\.(mp4|mov|webm|m4v)$/i.test(pathname)) return "video";
    if (/\.(jpg|jpeg|png|webp|gif)$/i.test(pathname)) return "image";

    return null;
}

async function fetchMedia(url) {
    const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 90000,
        maxContentLength: MAX_FILE_SIZE,
        maxBodyLength: MAX_FILE_SIZE,
        headers: HEADERS,
        validateStatus: status => status >= 200 && status < 300
    });

    const buffer = Buffer.from(response.data);

    if (buffer.length < MIN_FILE_SIZE) {
        throw new Error("Downloaded media is too small.");
    }

    if (buffer.length > MAX_FILE_SIZE) {
        throw new Error("Media exceeds 64 MB.");
    }

    const contentType = response.headers["content-type"] || "";
    const type = getExtension(url, contentType);

    if (!type) {
        throw new Error("Unsupported media format.");
    }

    return {
        buffer,
        type,
        mimetype: contentType.split(";")[0] || (
            type === "video" ? "video/mp4" : "image/jpeg"
        )
    };
}

// Extract media URLs from different API response structures.
function extractApiMedia(data) {
    const found = [];
    const seen = new Set();

    const mediaKeys = new Set([
        "play",
        "play_url",
        "video",
        "video_url",
        "download",
        "download_url",
        "hd",
        "hd_url",
        "sd",
        "sd_url",
        "image",
        "image_url",
        "display_url",
        "src",
        "url"
    ]);

    function walk(value, parentKey = "", depth = 0) {
        if (!value || depth > 8) return;

        if (typeof value === "string") {
            if (!mediaKeys.has(parentKey.toLowerCase())) return;

            const url = cleanUrl(value);
            if (!url || seen.has(url)) return;

            seen.add(url);
            found.push(url);
            return;
        }

        if (Array.isArray(value)) {
            for (const item of value) {
                if (typeof item === "string") {
                    const url = cleanUrl(item);
                    if (url && !seen.has(url)) {
                        seen.add(url);
                        found.push(url);
                    }
                } else {
                    walk(item, parentKey, depth + 1);
                }
            }
            return;
        }

        if (typeof value === "object") {
            for (const [key, item] of Object.entries(value)) {
                walk(item, key, depth + 1);
            }
        }
    }

    walk(data);

    return found;
}

async function downloadViaYtdlp(link) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "faceless-ig-"));

    try {
        const output = path.join(dir, "media.%(ext)s");

        await ytdlp(link, {
            output,
            format: "best[height<=720]/best",
            mergeOutputFormat: "mp4",
            noPlaylist: true,
            quiet: true,
            noWarnings: true,
            retries: 2,
            socketTimeout: 30
        });

        const files = fs.readdirSync(dir);

        const mediaFile = files.find(file =>
            /\.(mp4|m4v|mov|webm|jpg|jpeg|png|webp)$/i.test(file)
        );

        if (!mediaFile) {
            throw new Error("yt-dlp did not produce a supported media file.");
        }

        const filePath = path.join(dir, mediaFile);
        const buffer = fs.readFileSync(filePath);

        if (buffer.length < MIN_FILE_SIZE) {
            throw new Error("Downloaded file is too small.");
        }

        if (buffer.length > MAX_FILE_SIZE) {
            throw new Error("Media exceeds 64 MB.");
        }

        const isImage = /\.(jpg|jpeg|png|webp)$/i.test(mediaFile);

        return [{
            buffer,
            type: isImage ? "image" : "video",
            mimetype: isImage ? "image/jpeg" : "video/mp4"
        }];
    } finally {
        try {
            fs.rmSync(dir, { recursive: true, force: true });
        } catch {}
    }
}

async function downloadViaApi(link) {
    const endpoints = [
        `https://www.tikwm.com/api/instagram?url=${encodeURIComponent(link)}`,
        `https://api.davidcyriltech.com/download/instagram?url=${encodeURIComponent(link)}`
    ];

    let lastError = "";

    for (const endpoint of endpoints) {
        try {
            const response = await axios.get(endpoint, {
                timeout: 30000,
                headers: HEADERS
            });

            const data = response.data;

            if (!data || data.code === -1 || data.status === false) {
                throw new Error("API did not return media.");
            }

            const urls = extractApiMedia(data);

            if (!urls.length) {
                throw new Error("No media URL found in API response.");
            }

            const results = [];

            for (const url of urls.slice(0, 10)) {
                try {
                    const media = await fetchMedia(url);
                    results.push(media);
                } catch (error) {
                    console.log("[IG] Skipped media:", error.message);
                }
            }

            if (results.length) return results;

            throw new Error("Could not download API media.");
        } catch (error) {
            lastError = error.message;
            console.log("[IG API] Failed:", lastError);
        }
    }

    throw new Error(lastError || "All Instagram API backups failed.");
}

module.exports = {
    name: "instagram",
    aliases: ["ig", "igdl", "instagramdl", "instadl"],
    desc: "Download Instagram Reels, videos, images and carousels",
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
            from = ctx.from || m?.key?.remoteJid;
            reply = ctx.reply;
        }

        if (!sock || !from) return;

        if (!reply) {
            reply = async text =>
                sock.sendMessage(from, { text }, { quoted: m });
        }

        const link = args.join(" ").trim();

        if (!link) {
            return reply(
                "📸 *INSTAGRAM DOWNLOADER*\n\n" +
                "Usage:\n" +
                ".instagram https://www.instagram.com/reel/xxxxx/\n" +
                ".instagram https://www.instagram.com/p/xxxxx/\n\n" +
                "Send a public Instagram link."
            );
        }

        if (!validInstagramLink(link)) {
            return reply("❌ Invalid Instagram link. Send a valid public post or Reel URL.");
        }

        try {
            await reply("⏳ *Downloading Instagram media...*\n\nPlease wait.");

            let media;
            let source;

            try {
                media = await downloadViaYtdlp(link);
                source = "yt-dlp";
                console.log("[IG] yt-dlp download successful.");
            } catch (error) {
                console.log("[IG] yt-dlp failed:", error.message);

                media = await downloadViaApi(link);
                source = "API Backup";
            }

            if (!media || !media.length) {
                throw new Error("No downloadable media was returned.");
            }

            let sent = 0;

            for (const item of media) {
                if (!item.buffer || item.buffer.length < MIN_FILE_SIZE) continue;

                if (item.buffer.length > MAX_FILE_SIZE) continue;

                const caption =
                    `📸 *INSTAGRAM DOWNLOADED*\n\n` +
                    `🌐 Source: ${source}\n` +
                    `📦 Size: ${(item.buffer.length / 1024 / 1024).toFixed(2)} MB\n` +
                    `🏢 FACELESS TECH`;

                if (item.type === "video") {
                    await sock.sendMessage(from, {
                        video: item.buffer,
                        mimetype: item.mimetype || "video/mp4",
                        caption
                    }, { quoted: m });
                } else if (item.type === "image") {
                    await sock.sendMessage(from, {
                        image: item.buffer,
                        mimetype: item.mimetype || "image/jpeg",
                        caption
                    }, { quoted: m });
                } else {
                    continue;
                }

                sent++;
            }

            if (!sent) {
                throw new Error("No supported media could be sent.");
            }

            console.log(`[IG] Sent ${sent} media item(s) via ${source}.`);

        } catch (error) {
            console.error("[IG ERROR]", error);

            return reply(
                "❌ *INSTAGRAM DOWNLOAD FAILED*\n\n" +
                `${String(error.message || "Unknown error").slice(0, 250)}\n\n` +
                "Possible reasons:\n" +
                "• Account or post is private.\n" +
                "• Instagram blocked the downloader.\n" +
                "• API services are unavailable.\n" +
                "• The link is invalid or expired.\n\n" +
                "Try a public Instagram link again."
            );
        }
    }
};
