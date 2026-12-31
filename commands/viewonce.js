
"use strict";
// Commands/viewonce.js
// FACELESS X MD - MEDIA RE-SEND
// Baileys 7.2.4 - CommonJS

const {
    downloadMediaMessage
} = require("@whiskeysockets/baileys");

const pino = require("pino");

const logger = pino({ level: "silent" });

function unwrap(message) {
    let current = message;

    for (let i = 0; i < 10; i++) {
        if (!current || typeof current !== "object") break;

        const next =
            current.ephemeralMessage?.message ||
            current.documentWithCaptionMessage?.message ||
            current.editedMessage?.message;

        if (!next) break;
        current = next;
    }

    return current;
}

function getMessageType(message) {
    const content = unwrap(message);
    if (!content) return null;

    const types = [
        "imageMessage",
        "videoMessage",
        "audioMessage",
        "stickerMessage",
        "documentMessage"
    ];

    for (const type of types) {
        if (content[type]) {
            return {
                type,
                media: content[type],
                content
            };
        }
    }

    const text =
        content.conversation ||
        content.extendedTextMessage?.text;

    if (text) {
        return {
            type: "text",
            text,
            content
        };
    }

    return null;
}

function getQuotedMessage(m) {
    const quoted = m?.quoted;

    if (quoted?.message) {
        return {
            key: quoted.key || {
                remoteJid: m.key.remoteJid,
                id: quoted.id,
                participant: quoted.participant,
                fromMe: false
            },
            message: quoted.message
        };
    }

    const content = unwrap(m?.message);
    if (!content) return null;

    const context =
        content.extendedTextMessage?.contextInfo ||
        content.imageMessage?.contextInfo ||
        content.videoMessage?.contextInfo ||
        content.audioMessage?.contextInfo ||
        content.documentMessage?.contextInfo;

    if (!context?.quotedMessage || !context?.stanzaId) {
        return null;
    }

    return {
        key: {
            remoteJid: m.key.remoteJid,
            id: context.stanzaId,
            participant: context.participant,
            fromMe: false
        },
        message: context.quotedMessage
    };
}

async function downloadMedia(sock, quoted) {
    const buffer = await downloadMediaMessage(
        quoted,
        "buffer",
        {},
        {
            logger,
            reuploadRequest: sock.updateMediaMessage
        }
    );

    if (!Buffer.isBuffer(buffer) || buffer.length < 100) {
        throw new Error("Downloaded media is empty.");
    }

    return buffer;
}

async function sendMedia(sock, chat, quotedMessage, mediaInfo, buffer) {
    const media = mediaInfo.media;
    const caption = media.caption || "";

    switch (mediaInfo.type) {
        case "imageMessage":
            return sock.sendMessage(chat, {
                image: buffer,
                mimetype: media.mimetype || "image/jpeg",
                caption
            }, { quoted: quotedMessage });

        case "videoMessage":
            return sock.sendMessage(chat, {
                video: buffer,
                mimetype: media.mimetype || "video/mp4",
                caption,
                gifPlayback: Boolean(media.gifPlayback)
            }, { quoted: quotedMessage });

        case "audioMessage":
            return sock.sendMessage(chat, {
                audio: buffer,
                mimetype: media.mimetype || "audio/ogg; codecs=opus",
                ptt: Boolean(media.ptt)
            }, { quoted: quotedMessage });

        case "stickerMessage":
            return sock.sendMessage(chat, {
                sticker: buffer
            }, { quoted: quotedMessage });

        case "documentMessage":
            return sock.sendMessage(chat, {
                document: buffer,
                mimetype: media.mimetype || "application/octet-stream",
                fileName: media.fileName || "shared-file"
            }, { quoted: quotedMessage });

        default:
            throw new Error("Unsupported media type.");
    }
}

module.exports = {
    name: "bypasser",
    aliases: ["restoreviewonce"],
    desc: "Resend normally shared media or text",
    category: "General",
    ownerOnly: true,

    execute: async (a, b, c) => {
        let sock, m, from, reply, isOwner;

        if (a?.sock) {
            ({ sock, m, from, reply, isOwner } = a);
        } else {
            sock = a;
            m = b;

            const ctx = c || {};
            from = ctx.from || m?.key?.remoteJid;
            reply = ctx.reply;
            isOwner = ctx.isOwner;
        }

        if (!sock || !m || !from) return;

        if (!reply) {
            reply = text =>
                sock.sendMessage(from, {
                    text: String(text)
                }, { quoted: m });
        }

        if (!isOwner && !m.key?.fromMe && !m.isOwner) {
            return reply("❌ Owner only.");
        }

        try {
            const quoted = getQuotedMessage(m);

            if (!quoted?.message) {
                return reply(
                    "📩 Reply to a normally shared image, video, audio, sticker, document or text."
                );
            }

            const info = getMessageType(quoted.message);

            if (!info) {
                return reply("❌ Unsupported or empty message.");
            }

            if (info.type === "text") {
                await sock.sendMessage(from, {
                    text: info.text
                }, { quoted: m });

                return;
            }

            await reply("⏳ Processing shared media...");

            const buffer = await downloadMedia(sock, quoted);

            await sendMedia(sock, from, m, info, buffer);

            console.log(
                `[VV] Resent ${info.type}: ${buffer.length} bytes`
            );

        } catch (error) {
            console.error("[VV ERROR]", error);

            return reply(
                "❌ Media resend failed.\n\n" +
                String(error.message || "Unknown error").slice(0, 250)
            );
        }
    }
};
