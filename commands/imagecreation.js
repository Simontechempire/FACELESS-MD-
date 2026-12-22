"use strict";
// Commands/ai/imagecreation.js - .imagecreation cat - FIXED SHARP / CLEAR
// FIX: Short prompt "cat" = blurry. Now auto-expand to detailed sharp prompt + enhance=true + 1280px
// FIX: Reject small/blurry file (<40KB) and retry with different seed

const axios = require("axios");

function enhancePrompt(prompt) {
  const p = prompt.trim();
  // If user already give long detailed prompt, keep am
  if (p.length > 60) return p;
  // Expand short prompt to sharp detailed prompt
  return `${p}, highly detailed, sharp focus, ultra clear, high resolution, professional photography, 4k quality, vivid colors, clean details, realistic lighting, no blur, no distortion, perfect face, perfect hands`;
}

function isRealImage(buf, contentType) {
  if (!buf || buf.length < 40000) return false; // <40KB = blurry / broken
  if (contentType && !contentType.startsWith("image/")) return false;
  // Check JPEG / PNG / WebP magic bytes
  if (buf[0] === 0xFF && buf[1] === 0xD8) return true; // JPEG
  if (buf[0] === 0x89 && buf[1] === 0x50) return true; // PNG
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return true;
  return buf.length > 80000; // Large unknown = likely real
}

async function generateOne(prompt, seed, width, height) {
  const enhanced = enhancePrompt(prompt);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhanced)}?width=${width}&height=${height}&seed=${seed}&nologo=true&enhance=true&private=true&model=flux&safe=false`;
  console.log("[IMAGECREATION] Trying:", url.slice(0, 150));
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 90000,
    maxContentLength: 20 * 1024 * 1024,
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36" }
  });
  const buf = Buffer.from(res.data);
  const ct = res.headers["content-type"] || "";
  if (!isRealImage(buf, ct)) throw new Error(`Blurry/small image (${(buf.length/1024).toFixed(0)}KB, ${ct})`);
  return buf;
}

module.exports = {
  name: "imagecreation",
  aliases: ["image", "imagine", "createimage", "genimage", "aiimage", "draw"],
  desc: "Create SHARP clear image with short prompt",
  category: "AI",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const prompt = args.join(" ").trim();

    if (!prompt) {
      return reply(
        `🎨 *IMAGE CREATION*\n\n` +
        `Create SHARP image with short prompt:\n\n` +
        `.imagecreation cat\n` +
        `.image dog wearing glasses\n` +
        `.image beautiful girl\n` +
        `.image Lagos street at night\n` +
        `.image Ronaldo playing football\n\n` +
        `Just type short prompt, bot go draw am sharp.`
      );
    }

    try {
      await reply(`🎨 Creating SHARP image for: *${prompt}*...\nWait small ⏳ (enhancing quality...)`);

      let buf = null;
      let lastErr = null;
      // Try 3 seeds, reject blurry/small ones
      for (let i = 0; i < 3; i++) {
        try {
          const seed = Math.floor(Math.random() * 999999);
          buf = await generateOne(prompt, seed, 1280, 1280);
          console.log(`[IMAGECREATION] OK - ${(buf.length/1024).toFixed(0)}KB`);
          break;
        } catch (e) {
          lastErr = e;
          console.log(`[IMAGECREATION] Try ${i+1} failed:`, e.message);
        }
      }
      if (!buf) throw new Error(lastErr?.message || "All tries failed");

      await sock.sendMessage(from, {
        image: buf,
        caption:
          `🎨 *IMAGE CREATED - HD*\n\n` +
          `Prompt: ${prompt}\n` +
          `Quality: 1280x1280 Sharp / Enhanced\n\n` +
          `To create another:\n.imagecreation ${prompt}\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[IMAGECREATION ERROR]", e);
      return reply("❌ Failed to create sharp image. Try again with more details.\n\nExample:\n.imagecreation a cute white cat sitting in Lagos street, sunny day");
    }
  }
};
