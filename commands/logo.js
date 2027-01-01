"use strict";
// Commands/logo.js
// FACELESS X MD - REAL LOGO GENERATOR V2 - NO API KEY, NO 404
// .logo fire SIMON MD
// .logo1 SIMON MD
// .logo neon SIMON MD
// FIX: Old siputzx API don expire / 404. Now Pollinations (free, no key) + fallbacks.

const axios = require("axios");

const STYLES = {
    logo1: "blackpink", logo2: "neon", logo3: "glitch", logo4: "bear",
    logo5: "futuristic", logo6: "3d", logo7: "fire", logo8: "matrix",
    logo9: "metallic", logo10: "horror",
    logofire: "fire", logogold: "golden", logosilver: "silver",
    logoneon: "neon", logoblood: "blood", logolava: "lava",
    logoice: "ice", logogalaxy: "galaxy", logothunder: "thunder",
    logopubg: "pubg", logoff: "ff", logoanime: "anime",
    logomarvel: "marvel", logodc: "dc", logogaming: "gaming",
    logo3d: "3d", logoname: "3d", logotext: "3d",
    textpro1: "blackpink", textpro2: "neon", textpro3: "glitch",
    textpro4: "bear", textpro5: "futuristic", textpro6: "3d",
    textpro7: "fire", textpro8: "matrix", textpro9: "metallic", textpro10: "horror",
    ephoto1: "3d", ephoto2: "neon", ephoto3: "fire", ephoto4: "golden", ephoto5: "galaxy",
    banner: "3d", thumbnail: "3d", ytthumb: "3d", cover: "3d", gaminglogo: "gaming"
};

const AVAILABLE_STYLES = [
    "blackpink", "neon", "glitch", "bear",
    "futuristic", "3d", "fire", "matrix",
    "metallic", "horror", "golden", "silver",
    "blood", "lava", "ice", "galaxy",
    "thunder", "pubg", "ff", "anime",
    "marvel", "dc", "gaming"
];

// Style -> AI prompt, so logo go actually look like that style
const STYLE_PROMPTS = {
  fire: "burning fire flames, orange red hot glowing letters, dark background, dramatic",
  neon: "glowing neon lights, pink blue neon tube letters, dark background, vibrant",
  blackpink: "black and pink stylish glossy letters, kpop style, elegant, dark background",
  glitch: "glitch effect, distorted RGB letters, cyberpunk, digital error effect",
  bear: "cute teddy bear style, fluffy soft letters, playful",
  futuristic: "futuristic sci-fi metallic letters, blue glow, high tech",
  "3d": "bold 3D glossy letters, depth, shadow, premium logo style",
  matrix: "matrix green code rain, hacker style green glowing letters, black background",
  metallic: "shiny chrome metallic letters, silver metal texture, reflective",
  horror: "horror blood dripping letters, scary dark, red blood effect",
  golden: "luxury golden gold letters, shiny gold texture, black background, elegant",
  silver: "shiny silver chrome letters, metallic, elegant",
  blood: "blood dripping red letters, horror, dark background",
  lava: "molten lava flowing letters, orange glowing cracks, volcanic",
  ice: "frozen ice crystal letters, blue frost, cold glowing",
  galaxy: "galaxy space stars nebula letters, purple blue cosmic",
  thunder: "lightning thunder electric blue letters, storm, energy",
  pubg: "pubg battle royale style, military bold orange letters, gaming",
  ff: "free fire gaming style, bold aggressive letters, orange yellow",
  anime: "anime style colorful bold letters, japanese pop, vibrant",
  marvel: "marvel superhero bold red white letters, comic style",
  dc: "dc comics dark blue bold letters, superhero style",
  gaming: "esports gaming logo, bold aggressive letters, neon, dark background",
};

function getCommand(m) {
    const raw = m?.message?.conversation || m?.message?.extendedTextMessage?.text || m?.message?.imageMessage?.caption || m?.message?.videoMessage?.caption || "";
    return raw.trim().split(/\s+/)[0].replace(/^[.!/#]/, "").toLowerCase();
}

function isRealImage(buf, type) {
  if (!buf || buf.length < 1000) return false;
  const head = buf.slice(0, 200).toString("utf8", 0, 200).toLowerCase();
  if (head.includes("<html") || head.includes("<!doctype") || head.includes("404") || head.includes("not found") || head.includes("expired")) return false;
  return (type || "").startsWith("image/") || buf[0] === 0xFF && buf[1] === 0xD8 || buf[0] === 0x89 && buf[1] === 0x50;
}

async function downloadImage(url) {
    const r = await axios.get(url, {
        responseType: "arraybuffer", timeout: 60000,
        maxContentLength: 15 * 1024 * 1024, maxBodyLength: 15 * 1024 * 1024,
        headers: { "User-Agent": "Mozilla/5.0" },
        validateStatus: s => s === 200
    });
    const type = String(r.headers?.["content-type"] || "").toLowerCase();
    const buf = Buffer.from(r.data);
    if (!isRealImage(buf, type)) throw new Error("API did not return a valid image - 404 / HTML");
    return { buffer: buf, type: type.split(";")[0] || "image/jpeg" };
}

// ===== NEW: NO API KEY - Pollinations AI (free, no expire) =====
async function generateLogo(style, text) {
  const styleDesc = STYLE_PROMPTS[style] || STYLE_PROMPTS["3d"];
  // Prompt must put text in quotes, so AI go write am correctly
  const prompt = `Professional logo design, text "${text}" in big bold clear readable letters, ${styleDesc}, centered, high quality logo, no extra text, no watermark, clean background`;
  const seed = Math.floor(Math.random() * 100000);

  const urls = [
    // 1. Pollinations - Primary, free, no key, no 404
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${seed}&model=flux&nologo=true`,
    // 2. Pollinations backup model
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${seed}&nologo=true`,
    // 3. Pollinations turbo - fastest
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&seed=${seed}&model=turbo&nologo=true`,
  ];

  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await downloadImage(url);
      return res;
    } catch (e) {
      console.log("[LOGO FAIL]", e.response?.status || e.message);
      lastErr = e;
      continue;
    }
  }
  throw lastErr || new Error("All logo APIs failed");
}

module.exports = {
    name: "logo",
    aliases: [...Object.keys(STYLES)],
    desc: "Generate and download logos - No API Key",
    category: "Maker",
    ownerOnly: false,
    execute: async (a, b, c) => {
        let sock, m, args, from, reply;
        if (a?.sock) ({ sock, m, args = [], from, reply } = a);
        else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid || m?.chat; reply = ctx.reply; }
        if (!sock || !from) return;
        if (typeof reply !== "function") reply = async text => sock.sendMessage(from, { text }, { quoted: m });
        if (!Array.isArray(args)) args = String(args || "").trim().split(/\s+/);

        const cmd = getCommand(m) || "logo";
        let style = STYLES[cmd];
        let logoText = "";

        if (cmd === "logo") {
            const requestedStyle = String(args[0] || "").toLowerCase();
            if (AVAILABLE_STYLES.includes(requestedStyle)) { style = requestedStyle; logoText = args.slice(1).join(" ").trim(); }
            else { style = "3d"; logoText = args.join(" ").trim(); }
        } else { style = style || "3d"; logoText = args.join(" ").trim(); }

        if (!logoText) {
            return reply(
                "🎨 *FACELESS LOGO MAKER*\n\n" +
                "*Usage:*\n.logo fire SIMON MD\n.logo neon FACELESS\n.logo1 SIMON MD\n.logogold FACELESS TECH\n\n" +
                "*Available styles:*\n" + AVAILABLE_STYLES.join(", ") +
                "\n\nNo API key needed. Your logo will be sent as an image."
            );
        }
        if (logoText.length > 40) return reply("❌ Logo text is too long. Maximum: 40 characters.");

        await reply("🎨 *GENERATING YOUR LOGO...*\n\n" + `✍️ Text: ${logoText}\n✨ Style: ${style}\n\n` + "Please wait... (10-20 secs, AI dey draw am)");

        try {
            const result = await generateLogo(style, logoText);
            const caption = "🎨 *LOGO GENERATED SUCCESSFULLY*\n\n" + `✍️ Text: ${logoText}\n✨ Style: ${style}\n\n` + "🏢 *FACELESS TECH*\nYour logo is ready to download.";
            await sock.sendMessage(from, {
                image: result.buffer,
                mimetype: result.type,
                fileName: `faceless-${style}-logo.jpg`,
                caption
            }, { quoted: m });
        } catch (error) {
            console.error("[LOGO GENERATOR ERROR]", error.response?.status || "", error.message);
            return reply("❌ *LOGO GENERATION FAILED*\n\nReason: " + error.message + "\n\nTry again: .logo fire " + logoText + "\nIf e still fail, try another style.");
        }
    }
};
