
"use strict";

// ============================================
// FACELESS X MD - PINTEREST DOWNLOADER
// Real image extraction + quality validation
//
// .pinterest girl baddies
// .pinterest more
// .pinterest https://pin.it/xxxx
// ============================================

const axios = require("axios");
const sharp = require("sharp");

const SESSIONS = new Map();
const BUSY = new Set();

const HEADERS = {
    "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
    "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8"
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function cleanUrl(value) {
    if (!value) return null;

    let url = String(value)
        .replace(/\\u002F/g, "/")
        .replace(/\\\//g, "/")
        .replace(/&amp;/g, "&")
        .replace(/\\u0026/g, "&")
        .replace(/\\u003D/g, "=")
        .trim();

    url = url.replace(/^["']|["']$/g, "");

    if (!/^https?:\/\//i.test(url)) return null;

    try {
        const parsed = new URL(url);

        if (
            !parsed.hostname.endsWith("pinimg.com") &&
            !parsed.hostname.endsWith("pinterest.com")
        ) return null;

        if (!parsed.hostname.endsWith("pinimg.com")) return null;

        return parsed.toString();
    } catch {
        return null;
    }
}

function imageVariants(url) {
    const original = cleanUrl(url);
    if (!original) return [];

    const variants = [original];

    // Try a larger Pinterest CDN version when a size folder exists.
    const large = original.replace(
        /\/(170x|236x|474x|564x|736x|1200x)\//i,
        "/736x/"
    );

    if (large !== original) variants.push(large);

    const originalSize = original.replace(
        /\/(170x|236x|474x|564x|736x|1200x)\//i,
        "/originals/"
    );

    if (originalSize !== original) variants.push(originalSize);

    return [...new Set(variants)];
}

function extractUrls(value, output = [], depth = 0) {
    if (depth > 8 || value == null) return output;

    if (typeof value === "string") {
        const matches = value.match(
            /https?:\\?\/\\?\/i\.pinimg\.com[^"'\\\s<>]+/gi
        ) || [];

        for (const match of matches) {
            const url = cleanUrl(match);
            if (url && !output.includes(url)) output.push(url);
        }

        const direct = cleanUrl(value);
        if (direct && !output.includes(direct)) output.push(direct);

        return output;
    }

    if (Array.isArray(value)) {
        for (const item of value) {
            extractUrls(item, output, depth + 1);
        }
        return output;
    }

    if (typeof value === "object") {
        for (const item of Object.values(value)) {
            extractUrls(item, output, depth + 1);
        }
    }

    return output;
}

function extractHtmlImages(html) {
    const results = [];

    const patterns = [
        /https?:\\?\/\\?\/i\.pinimg\.com[^"'\\\s<>]+/gi,
        /https?:\/\/i\.pinimg\.com[^"'\\\s<>]+/gi
    ];

    for (const pattern of patterns) {
        const matches = html.match(pattern) || [];

        for (let item of matches) {
            item = item
                .replace(/\\u002F/g, "/")
                .replace(/\\\//g, "/")
                .replace(/&amp;/g, "&")
                .replace(/\\u0026/g, "&");

            const url = cleanUrl(item);

            if (url && !results.includes(url)) {
                results.push(url);
            }
        }
    }

    // Pinterest sometimes stores image URLs in JSON fields.
    const jsonPatterns = [
        /"url"\s*:\s*"(https?:[^"]+pinimg\.com[^"]+)"/gi,
        /"orig"\s*:\s*\{[^}]*"url"\s*:\s*"(https?:[^"]+)"/gi,
        /"images"\s*:\s*\{[^}]*"url"\s*:\s*"(https?:[^"]+)"/gi
    ];

    for (const pattern of jsonPatterns) {
        let match;

        while ((match = pattern.exec(html)) !== null) {
            const url = cleanUrl(match[1]);

            if (url && !results.includes(url)) {
                results.push(url);
            }
        }
    }

    return results;
}

async function getPage(url) {
    const response = await axios.get(url, {
        timeout: 35000,
        maxRedirects: 10,
        headers: {
            ...HEADERS,
            Accept: "text/html,application/xhtml+xml"
        },
        responseType: "text",
        validateStatus: status => status >= 200 && status < 400
    });

    return {
        html: String(response.data || ""),
        finalUrl: response.request?.res?.responseUrl || url
    };
}

// Detect nearly blank, extremely blurry and placeholder images.
async function validateImage(buffer) {
    try {
        const metadata = await sharp(buffer, {
            failOn: "none"
        }).metadata();

        if (!metadata.width || !metadata.height) return false;
        if (metadata.width < 200 || metadata.height < 200) return false;

        const { data, info } = await sharp(buffer, {
            failOn: "none"
        })
            .rotate()
            .resize(64, 64, {
                fit: "fill"
            })
            .removeAlpha()
            .raw()
            .toBuffer({
                resolveWithObject: true
            });

        if (info.channels < 3) return false;

        let pinkPixels = 0;
        let edgeTotal = 0;
        let edgeCount = 0;
        let luminanceTotal = 0;
        let luminanceSquared = 0;

        const width = info.width;
        const height = info.height;

        const gray = new Float32Array(width * height);

        for (let i = 0, p = 0; i < data.length; i += info.channels, p++) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            gray[p] = lum;
            luminanceTotal += lum;
            luminanceSquared += lum * lum;

            if (
                r > 175 &&
                r > g * 1.20 &&
                b > g * 1.08 &&
                r > b * 0.85
            ) {
                pinkPixels++;
            }
        }

        const total = width * height;
        const average = luminanceTotal / total;

        const variance =
            luminanceSquared / total - average * average;

        // Estimate detail using neighboring pixel differences.
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const i = y * width + x;

                const horizontal = Math.abs(
                    gray[i] - gray[i + 1]
                );

                const vertical = Math.abs(
                    gray[i] - gray[i + width]
                );

                edgeTotal += horizontal + vertical;
                edgeCount += 2;
            }
        }

        const edgeAverage = edgeTotal / Math.max(1, edgeCount);
        const pinkRatio = pinkPixels / total;

        // Reject near-solid images and very low-detail placeholders.
        if (variance < 12) return false;

        if (pinkRatio > 0.88 && edgeAverage < 5) {
            return false;
        }

        if (edgeAverage < 1.1 && variance < 100) {
            return false;
        }

        return true;
    } catch (error) {
        console.log("[PIN VALIDATION]", error.message);
        return false;
    }
}

async function fetchBuffer(url) {
    let lastError;

    for (const candidate of imageVariants(url)) {
        try {
            const response = await axios.get(candidate, {
                responseType: "arraybuffer",
                timeout: 35000,
                maxRedirects: 8,
                maxContentLength: 25 * 1024 * 1024,
                headers: {
                    ...HEADERS,
                    Referer: "https://www.pinterest.com/"
                },
                validateStatus: status =>
                    status >= 200 && status < 300
            });

            const contentType = String(
                response.headers["content-type"] || ""
            ).toLowerCase();

            if (!contentType.startsWith("image/")) {
                throw new Error("URL did not return an image");
            }

            const buffer = Buffer.from(response.data);

            if (buffer.length < 12000) {
                throw new Error("Image file is too small");
            }

            if (buffer.length > 25 * 1024 * 1024) {
                throw new Error("Image is too large");
            }

            const valid = await validateImage(buffer);

            if (!valid) {
                throw new Error("Blurred or placeholder image rejected");
            }

            return buffer;
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error("Image download failed");
}

async function searchPinterest(query) {
    const all = [];

    function add(items) {
        for (const url of items || []) {
            const cleaned = cleanUrl(url);

            if (cleaned && !all.includes(cleaned)) {
                all.push(cleaned);
            }
        }
    }

    // 1. Pinterest search page.
    try {
        const url =
            "https://www.pinterest.com/search/pins/?q=" +
            encodeURIComponent(query);

        const page = await getPage(url);

        add(extractHtmlImages(page.html));

        console.log(
            `[PIN] Pinterest HTML results: ${all.length}`
        );
    } catch (error) {
        console.log("[PIN SEARCH]", error.message);
    }

    // 2. Siputzx API.
    if (all.length < 15) {
        try {
            const response = await axios.get(
                "https://api.siputzx.my.id/api/s/pinterest",
                {
                    params: { query },
                    timeout: 30000,
                    headers: HEADERS
                }
            );

            add(extractUrls(response.data));

            console.log(
                `[PIN] Siputzx total: ${all.length}`
            );
        } catch (error) {
            console.log("[PIN SIPUTZX]", error.message);
        }
    }

    // 3. Vreden API.
    if (all.length < 15) {
        try {
            const response = await axios.get(
                "https://api.vreden.my.id/api/pinterest",
                {
                    params: { query },
                    timeout: 30000,
                    headers: HEADERS
                }
            );

            add(extractUrls(response.data));

            console.log(
                `[PIN] Vreden total: ${all.length}`
            );
        } catch (error) {
            console.log("[PIN VREDEN]", error.message);
        }
    }

    // 4. Alternate search phrase.
    if (all.length < 10) {
        try {
            const alternate =
                "https://www.pinterest.com/search/pins/?q=" +
                encodeURIComponent(query + " profile picture");

            const page = await getPage(alternate);

            add(extractHtmlImages(page.html));
        } catch (error) {
            console.log("[PIN ALTERNATE]", error.message);
        }
    }

    return [...new Set(all)];
}

async function resolvePinterestLink(input) {
    const page = await getPage(input);

    let html = page.html;

    const metaPatterns = [
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i
    ];

    for (const pattern of metaPatterns) {
        const match = html.match(pattern);

        if (match?.[1]) {
            const image = cleanUrl(match[1]);

            if (image) return image;
        }
    }

    const images = extractHtmlImages(html);

    if (images.length) return images[0];

    throw new Error("Pinterest page did not expose an image");
}

async function sendBatch(sock, from, m, session) {
    let sent = 0;
    let checked = 0;

    const wanted = 10;

    while (sent < wanted && session.offset < session.images.length) {
        const url = session.images[session.offset];
        session.offset++;
        checked++;

        try {
            const buffer = await fetchBuffer(url);

            const number = session.sentTotal + 1;

            await sock.sendMessage(
                from,
                {
                    image: buffer,
                    mimetype: "image/jpeg",
                    caption:
                        `📌 *${session.query}*\n` +
                        `PFP ${number}\n\n` +
                        `🏢 FACELESS TECH`
                },
                { quoted: m }
            );

            session.sentTotal++;
            sent++;

            await sleep(700);
        } catch (error) {
            console.log(
                "[PIN SKIPPED]",
                error.message,
                url.slice(0, 100)
            );
        }
    }

    session.time = Date.now();

    if (sent > 0) {
        await sock.sendMessage(
            from,
            {
                text:
                    `✅ *${sent} REAL IMAGES SENT*\n\n` +
                    `Search: ${session.query}\n` +
                    `Checked: ${checked}\n` +
                    `More available: ${session.offset < session.images.length ? "YES" : "NO"}\n\n` +
                    (session.offset < session.images.length
                        ? "Type *.pinterest more* for the next batch."
                        : "No more results in this search. Try a new search.")
            },
            { quoted: m }
        );

        return;
    }

    await sock.sendMessage(
        from,
        {
            text:
                `❌ No usable images could be downloaded for *${session.query}*.\n\n` +
                `The available results failed image validation or download.\n` +
                `Try another search phrase.`
        },
        { quoted: m }
    );
}

async function sendSinglePin(sock, from, m, input) {
    const imageUrl = await resolvePinterestLink(input);
    const buffer = await fetchBuffer(imageUrl);

    await sock.sendMessage(
        from,
        {
            image: buffer,
            mimetype: "image/jpeg",
            caption:
                `📌 *PINTEREST IMAGE*\n\n` +
                `Source: ${input}\n\n` +
                `🏢 FACELESS TECH`
        },
        { quoted: m }
    );
}

function isPinterestLink(value) {
    try {
        const hostname = new URL(value).hostname
            .toLowerCase()
            .replace(/^www\./, "");

        return (
            hostname === "pinterest.com" ||
            hostname.endsWith(".pinterest.com") ||
            hostname === "pin.it"
        );
    } catch {
        return false;
    }
}

module.exports = {
    name: "pinterest",

    aliases: [
        "pinterestdl",
        "pindl",
        "pindownload",
        "pfp"
    ],

    desc: "Download real Pinterest images and PFPs",
    category: "Download",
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
            from = ctx.from || m?.key?.remoteJid;
            reply = ctx.reply;
        }

        if (!sock || !from) return;

        if (!reply) {
            reply = text =>
                sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
        }

        const input = args.join(" ").trim();
        const lower = input.toLowerCase();

        if (!input) {
            return reply(
                `📌 *FACELESS PINTEREST DOWNLOADER*\n\n` +
                `*Search PFPs:*\n` +
                `.pinterest girl baddies\n` +
                `.pinterest baddie pfp\n` +
                `.pinterest girl aesthetic\n\n` +
                `*Next batch:*\n` +
                `.pinterest more\n\n` +
                `*Download a pin:*\n` +
                `.pinterest https://pin.it/xxxx`
            );
        }

        if (BUSY.has(from)) {
            return reply(
                "⏳ A Pinterest download is already running in this chat. Please wait."
            );
        }

        BUSY.add(from);

        try {
            if (
                ["more", "next", "more pfp", "send me more"].includes(lower)
            ) {
                const session = SESSIONS.get(from);

                if (!session) {
                    return reply(
                        "❌ No previous Pinterest search found.\n\nTry:\n.pinterest girl baddies"
                    );
                }

                if (Date.now() - session.time > 30 * 60 * 1000) {
                    SESSIONS.delete(from);

                    return reply(
                        "⏰ Pinterest session expired. Start a new search."
                    );
                }

                if (session.offset >= session.images.length) {
                    return reply(
                        "❌ No more results in this search. Try a new search phrase."
                    );
                }

                await reply(
                    `🔎 Downloading the next batch for *${session.query}*...`
                );

                return await sendBatch(
                    sock,
                    from,
                    m,
                    session
                );
            }

            if (/^https?:\/\//i.test(input)) {
                if (!isPinterestLink(input)) {
                    return reply(
                        "❌ Please provide a valid Pinterest link."
                    );
                }

                await reply("📌 Resolving Pinterest image...");

                try {
                    await sendSinglePin(
                        sock,
                        from,
                        m,
                        input
                    );
                } catch (error) {
                    console.error(
                        "[PIN LINK ERROR]",
                        error.message
                    );

                    await reply(
                        `❌ Could not download this Pinterest pin.\n\n${error.message}\n\nTry searching by keyword:\n.pinterest girl baddies`
                    );
                }

                return;
            }

            await reply(
                `🔎 Searching Pinterest for *${input}*...\n\nChecking image quality before sending.`
            );

            const images = await searchPinterest(input);

            if (!images.length) {
                return reply(
                    `❌ No Pinterest images found for *${input}*.\n\nTry:\n.pinterest baddie pfp\n.pinterest girl aesthetic`
                );
            }

            const session = {
                query: input,
                images,
                offset: 0,
                sentTotal: 0,
                time: Date.now()
            };

            SESSIONS.set(from, session);

            await sendBatch(
                sock,
                from,
                m,
                session
            );
        } catch (error) {
            console.error("[PINTEREST ERROR]", error);

            await reply(
                `❌ Pinterest error:\n${String(error.message || error).slice(0, 250)}`
            );
        } finally {
            BUSY.delete(from);
        }
    }
};
