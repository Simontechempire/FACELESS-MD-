
"use strict";

// ============================================
// FACELESS X MD - SHAZAM MUSIC RECOGNITION
// Baileys 7.2.4
//
// .shazam       -> identify attached audio/video
// .shazam       -> identify quoted audio/video
// ============================================

const axios = require("axios");
const fs = require("fs");
const os = require("os");
const path = require("path");
const FormData = require("form-data");
const sharp = require("sharp");
const ffmpeg = require("ffmpeg-static");
const { execFile } = require("child_process");
const { promisify } = require("util");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

const execFileAsync = promisify(execFile);

const MAX_MEDIA_SIZE = 25 * 1024 * 1024;
const MAX_CLIP_SECONDS = 12;

const HEADERS = {
    "User-Agent": "FACELESS-X-MD/2.1",
    "Accept": "application/json"
};

const BUSY = new Set();

function getMessageContent(message) {
    let current = message;

    for (let i = 0; i < 10 && current; i++) {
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

        if (current.editedMessage?.message) {
            current = current.editedMessage.message;
            continue;
        }

        break;
    }

    return current || {};
}

function getContext(message) {
    const content = getMessageContent(message?.message);

    for (const value of Object.values(content)) {
        if (value?.contextInfo) {
            return value.contextInfo;
        }
    }

    return {};
}

function getMediaType(message) {
    const content = getMessageContent(message);

    if (content.audioMessage) return "audio";
    if (content.videoMessage) return "video";

    if (content.documentMessage) {
        const mime = String(
            content.documentMessage.mimetype || ""
        ).toLowerCase();

        if (mime.startsWith("audio/")) return "audio";
        if (mime.startsWith("video/")) return "video";
    }

    return null;
}

function cleanName(value) {
    return String(value || "Unknown")
        .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);
}

function getQuotedMessage(m, from) {
    const context = getContext(m);
    const quoted = context.quotedMessage;

    if (!quoted) return null;

    return {
        key: {
            remoteJid: from,
            id: context.stanzaId,
            participant: context.participant,
            fromMe: false
        },
        message: quoted
    };
}

async function getMedia(sock, m, from) {
    let target = m;
    let type = getMediaType(m?.message);

    if (!type) {
        target = getQuotedMessage(m, from);

        if (!target) return null;

        type = getMediaType(target.message);
    }

    if (!type) return null;

    if (typeof downloadMediaMessage !== "function") {
        throw new Error(
            "Baileys downloadMediaMessage is unavailable."
        );
    }

    const downloaded = await downloadMediaMessage(
        target,
        "buffer",
        {},
        {
            logger: {
                level: "silent",
                child: () => ({
                    trace() {},
                    debug() {},
                    info() {},
                    warn() {},
                    error() {},
                    fatal() {}
                })
            },
            reuploadRequest: sock.updateMediaMessage
                ? sock.updateMediaMessage.bind(sock)
                : undefined
        }
    );

    const buffer = Buffer.from(downloaded || []);

    if (!buffer.length) {
        throw new Error("WhatsApp media download returned empty data.");
    }

    if (buffer.length > MAX_MEDIA_SIZE) {
        throw new Error("Maximum media size is 25 MB.");
    }

    return { buffer, type };
}

async function convertToMp3(buffer, type) {
    if (!ffmpeg || !fs.existsSync(ffmpeg)) {
        throw new Error(
            "FFmpeg is unavailable. Check ffmpeg-static installation."
        );
    }

    const directory = fs.mkdtempSync(
        path.join(os.tmpdir(), "faceless-shazam-")
    );

    const input = path.join(
        directory,
        type === "video" ? "input.mp4" : "input.audio"
    );

    const output = path.join(directory, "recognition.mp3");

    try {
        fs.writeFileSync(input, buffer);

        await execFileAsync(ffmpeg, [
            "-hide_banner",
            "-loglevel", "error",
            "-y",
            "-i", input,
            "-t", String(MAX_CLIP_SECONDS),
            "-vn",
            "-ac", "1",
            "-ar", "44100",
            "-b:a", "128k",
            "-f", "mp3",
            output
        ], {
            timeout: 90000,
            maxBuffer: 5 * 1024 * 1024
        });

        if (!fs.existsSync(output)) {
            throw new Error("FFmpeg did not produce an audio file.");
        }

        const converted = fs.readFileSync(output);

        if (converted.length < 3000) {
            throw new Error("Audio clip is too short or empty.");
        }

        return converted;
    } finally {
        try {
            fs.rmSync(directory, {
                recursive: true,
                force: true
            });
        } catch {}
    }
}

async function recognizeSong(audioBuffer) {
    const token = process.env.AUDD_API_TOKEN;

    if (!token) {
        throw new Error(
            "AUDD_API_TOKEN is missing. Add your AudD API token to Render environment variables."
        );
    }

    const form = new FormData();

    form.append("api_token", token);
    form.append("return", "apple_music,spotify");
    form.append("file", audioBuffer, {
        filename: "faceless-recognition.mp3",
        contentType: "audio/mpeg"
    });

    const response = await axios.post(
        "https://api.audd.io/",
        form,
        {
            headers: {
                ...form.getHeaders(),
                ...HEADERS
            },
            timeout: 60000,
            maxBodyLength: 30 * 1024 * 1024,
            maxContentLength: 5 * 1024 * 1024
        }
    );

    const data = response.data;

    if (!data || data.status !== "success") {
        throw new Error(
            data?.error?.error_message ||
            data?.message ||
            "AudD recognition request failed."
        );
    }

    if (!data.result) return null;

    const result = data.result;

    return {
        title: result.title || "Unknown",
        artist: result.artist || "Unknown",
        album: result.album || "",
        releaseDate: result.release_date || "",
        label: result.label || "",
        songLink: result.song_link || "",
        appleMusic: result.apple_music?.url || "",
        spotify: result.spotify?.external_urls?.spotify || "",
        cover: result.spotify?.album?.images?.[0]?.url ||
            result.apple_music?.artwork?.url ||
            result.thumbnail_url ||
            ""
    };
}

async function sendSong(sock, from, m, song) {
    const title = cleanName(song.title);
    const artist = cleanName(song.artist);

    let text =
        `🎵 *FACELESS SHAZAM RESULT*\n\n` +
        `🎶 *Title:* ${title}\n` +
        `👤 *Artist:* ${artist}\n`;

    if (song.album) {
        text += `💿 *Album:* ${cleanName(song.album)}\n`;
    }

    if (song.releaseDate) {
        text += `📅 *Release:* ${song.releaseDate}\n`;
    }

    if (song.label) {
        text += `🏷️ *Label:* ${cleanName(song.label)}\n`;
    }

    text += "\n";

    if (song.songLink) {
        text += `🔗 *Song:* ${song.songLink}\n`;
    }

    if (song.appleMusic) {
        text += `🍎 *Apple Music:* ${song.appleMusic}\n`;
    }

    if (song.spotify) {
        text += `🟢 *Spotify:* ${song.spotify}\n`;
    }

    text += "\n🏢 *FACELESS TECH*";

    if (song.cover) {
        try {
            const response = await axios.get(song.cover, {
                responseType: "arraybuffer",
                timeout: 20000,
                maxContentLength: 8 * 1024 * 1024,
                headers: HEADERS
            });

            const image = Buffer.from(response.data);

            // Ensure cover is a valid image.
            await sharp(image).metadata();

            return sock.sendMessage(
                from,
                {
                    image,
                    caption: text
                },
                { quoted: m }
            );
        } catch (error) {
            console.log(
                "[SHAZAM COVER ERROR]",
                error.message
            );
        }
    }

    return sock.sendMessage(
        from,
        { text },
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

    desc: "Identify songs from WhatsApp audio and video",
    category: "Music",
    ownerOnly: false,

    execute: async (a, b, c) => {
        let sock;
        let m;
        let args;
        let from;
        let reply;

        if (a?.sock) {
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
            from =
                ctx.from ||
                m?.key?.remoteJid ||
                m?.chat ||
                m?.from;

            reply = ctx.reply || m?.reply;
        }

        if (!sock || !m || !from) return;

        if (!reply) {
            reply = text =>
                sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
        }

        if (BUSY.has(from)) {
            return reply(
                "⏳ Shazam is already processing media in this chat. Please wait."
            );
        }

        const message = getMessageContent(m.message);
        const currentType = getMediaType(message);
        const context = getContext(m);
        const quotedType = getMediaType(context.quotedMessage);

        if (!currentType && !quotedType) {
            return reply(
                `🎧 *FACELESS SHAZAM*\n\n` +
                `Send an audio file, voice note or video with:\n` +
                `*.shazam*\n\n` +
                `Or reply to an audio/video with:\n` +
                `*.shazam*\n\n` +
                `💡 Use a clear music clip of around 10-12 seconds.`
            );
        }

        BUSY.add(from);

        try {
            await reply(
                "🎧 Downloading your audio/video..."
            );

            const media = await getMedia(
                sock,
                m,
                from
            );

            if (!media) {
                throw new Error(
                    "No supported audio or video was found."
                );
            }

            await reply(
                "🎼 Preparing audio for music recognition..."
            );

            const audio = await convertToMp3(
                media.buffer,
                media.type
            );

            await reply(
                "🔎 Listening and identifying the song..."
            );

            const song = await recognizeSong(audio);

            if (!song) {
                return reply(
                    `❌ *No song identified.*\n\n` +
                    `Try another clip:\n` +
                    `• Use 10-12 seconds of music.\n` +
                    `• Make the music loud and clear.\n` +
                    `• Avoid speech and background noise.\n` +
                    `• Try a different section of the song.`
                );
            }

            await sendSong(
                sock,
                from,
                m,
                song
            );

        } catch (error) {
            console.error(
                "[FACELESS SHAZAM ERROR]",
                error
            );

            const message = String(
                error.message || error
            );

            await reply(
                `❌ *SHAZAM ERROR*\n\n` +
                `${message.slice(0, 500)}`
            );
        } finally {
            BUSY.delete(from);
        }
    }
};
