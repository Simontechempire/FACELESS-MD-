
"use strict";

// Commands/logo.js
// FACELESS X MD - REAL LOGO GENERATOR
// .logo fire SIMON MD
// .logo1 SIMON MD
// .logo neon SIMON MD

const axios = require("axios");

const STYLES = {
    logo1: "blackpink",
    logo2: "neon",
    logo3: "glitch",
    logo4: "bear",
    logo5: "futuristic",
    logo6: "3d",
    logo7: "fire",
    logo8: "matrix",
    logo9: "metallic",
    logo10: "horror",

    logofire: "fire",
    logogold: "golden",
    logosilver: "silver",
    logoneon: "neon",
    logoblood: "blood",
    logolava: "lava",
    logoice: "ice",
    logogalaxy: "galaxy",
    logothunder: "thunder",
    logopubg: "pubg",
    logoff: "ff",
    logoanime: "anime",
    logomarvel: "marvel",
    logodc: "dc",
    logogaming: "gaming",
    logo3d: "3d",
    logoname: "3d",
    logotext: "3d",

    textpro1: "blackpink",
    textpro2: "neon",
    textpro3: "glitch",
    textpro4: "bear",
    textpro5: "futuristic",
    textpro6: "3d",
    textpro7: "fire",
    textpro8: "matrix",
    textpro9: "metallic",
    textpro10: "horror",

    ephoto1: "3d",
    ephoto2: "neon",
    ephoto3: "fire",
    ephoto4: "golden",
    ephoto5: "galaxy",

    banner: "3d",
    thumbnail: "3d",
    ytthumb: "3d",
    cover: "3d",
    gaminglogo: "gaming"
};

const AVAILABLE_STYLES = [
    "blackpink", "neon", "glitch", "bear",
    "futuristic", "3d", "fire", "matrix",
    "metallic", "horror", "golden", "silver",
    "blood", "lava", "ice", "galaxy",
    "thunder", "pubg", "ff", "anime",
    "marvel", "dc", "gaming"
];

function getCommand(m) {
    const raw =
        m?.message?.conversation ||
        m?.message?.extendedTextMessage?.text ||
        m?.message?.imageMessage?.caption ||
        m?.message?.videoMessage?.caption ||
        "";

    return raw.trim().split(/\s+/)[0]
        .replace(/^[.!/#]/, "")
        .toLowerCase();
}

function getImageBuffer(data) {
    if (Buffer.isBuffer(data)) return data;

    if (data instanceof ArrayBuffer) {
        return Buffer.from(data);
    }

    if (typeof data === "string") {
        const match = data.match(/^data:image\/\w+;base64,(.+)$/);
        if (match) return Buffer.from(match[1], "base64");
    }

    return null;
}

async function downloadImage(url) {
    const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 60000,
        maxContentLength: 15 * 1024 * 1024,
        maxBodyLength: 15 * 1024 * 1024,
        headers: {
            "User-Agent": "Mozilla/5.0"
        },
        validateStatus: status => status === 200
    });

    const type = String(
        response.headers?.["content-type"] || ""
    ).toLowerCase();

    const buffer = Buffer.from(response.data);

    if (
        !type.startsWith("image/") ||
        buffer.length < 1000
    ) {
        throw new Error("API did not return a valid image.");
    }

    return {
        buffer,
        type: type.split(";")[0]
    };
}

async function generateLogo(style, text) {
    const url =
        `https://api.siputzx.my.id/api/textpro/${encodeURIComponent(style)}` +
        `?text=${encodeURIComponent(text)}`;

    const response = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 45000,
        maxContentLength: 15 * 1024 * 1024,
        validateStatus: status => status === 200,
        headers: {
            "User-Agent": "Mozilla/5.0",
            Accept: "image/*, application/json"
        }
    });

    const type = String(
        response.headers?.["content-type"] || ""
    ).toLowerCase();

    if (type.startsWith("image/")) {
        const buffer = Buffer.from(response.data);

        if (buffer.length > 1000) {
            return {
                buffer,
                type: type.split(";")[0]
            };
        }
    }

    // Some APIs return an image URL inside JSON.
    let json;

    try {
        json = JSON.parse(
            Buffer.from(response.data).toString("utf8")
        );
    } catch (_) {}

    const imageUrl =
        typeof json === "string" ? json :
        json?.result ||
        json?.url ||
        json?.image ||
        json?.data?.url ||
        json?.data?.image;

    if (typeof imageUrl === "string") {
        return downloadImage(imageUrl);
    }

    throw new Error("Logo API returned an unsupported response.");
}

module.exports = {
    name: "logo",

    aliases: [
        ...Object.keys(STYLES)
    ],

    desc: "Generate and download logos",
    category: "Maker",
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
            from = ctx.from || m?.key?.remoteJid || m?.chat;
            reply = ctx.reply;
        }

        if (!sock || !from) return;

        if (typeof reply !== "function") {
            reply = async text =>
                sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
        }

        if (!Array.isArray(args)) {
            args = String(args || "").trim().split(/\s+/);
        }

        const cmd = getCommand(m) || "logo";

        let style = STYLES[cmd];
        let logoText = "";

        if (cmd === "logo") {
            const requestedStyle =
                String(args[0] || "").toLowerCase();

            if (AVAILABLE_STYLES.includes(requestedStyle)) {
                style = requestedStyle;
                logoText = args.slice(1).join(" ").trim();
            } else {
                style = "3d";
                logoText = args.join(" ").trim();
            }
        } else {
            style = style || "3d";
            logoText = args.join(" ").trim();
        }

        if (!logoText) {
            return reply(
                "🎨 *FACELESS LOGO MAKER*\n\n" +
                "*Usage:*\n" +
                ".logo fire SIMON MD\n" +
                ".logo neon FACELESS\n" +
                ".logo1 SIMON MD\n" +
                ".logogold FACELESS TECH\n\n" +
                "*Available styles:*\n" +
                AVAILABLE_STYLES.join(", ") +
                "\n\nYour generated logo will be sent as an image."
            );
        }

        if (logoText.length > 40) {
            return reply("❌ Logo text is too long. Maximum: 40 characters.");
        }

        await reply(
            "🎨 *GENERATING YOUR LOGO...*\n\n" +
            `✍️ Text: ${logoText}\n` +
            `✨ Style: ${style}\n\n` +
            "Please wait..."
        );

        try {
            const result = await generateLogo(style, logoText);

            const caption =
                "🎨 *LOGO GENERATED SUCCESSFULLY*\n\n" +
                `✍️ Text: ${logoText}\n` +
                `✨ Style: ${style}\n\n` +
                "🏢 *FACELESS TECH*\n" +
                "Your logo is ready to download.";

            await sock.sendMessage(
                from,
                {
                    image: result.buffer,
                    mimetype: result.type,
                    fileName: `faceless-${style}-logo.${result.type === "image/png" ? "png" : "jpg"}`,
                    caption
                },
                { quoted: m }
            );

        } catch (error) {
            console.error(
                "[LOGO GENERATOR ERROR]",
                error.response?.status || "",
                error.message
            );

            return reply(
                "❌ *LOGO GENERATION FAILED*\n\n" +
                `Reason: ${error.message}\n\n` +
                "The image provider may be unavailable or may not support this style. Try again later."
            );
        }
    }
};
