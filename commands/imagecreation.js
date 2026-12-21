"use strict";
// Commands/ai/imagecreation.js - .imagecreation cat / .image a boy
// Create images with short prompt - no long prompt needed
// FACELESS TECH - 2348071569915 | 2348122029123

const axios = require("axios");

module.exports = {
  name: "imagecreation",
  aliases: ["image", "imagine", "createimage", "genimage", "aiimage", "draw"],
  desc: "Create image with short prompt",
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
        `Create image with short prompt:\n\n` +
        `.imagecreation cat\n` +
        `.image dog wearing glasses\n` +
        `.image beautiful girl\n` +
        `.image Lagos street at night\n` +
        `.image Ronaldo playing football\n` +
        `.image house for village\n\n` +
        `Just type short prompt, bot go draw am.`
      );
    }

    try {
      await reply(`🎨 Creating image for: *${prompt}*...\nWait small ⏳`);

      // Free image AI - Pollinations - no API key needed
      const cleanPrompt = encodeURIComponent(prompt);
      const imageUrl = `https://image.pollinations.ai/prompt/${cleanPrompt}?width=1024&height=1024&seed=${Math.floor(Math.random() * 999999)}&nologo=true&model=flux`;

      const res = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 60000,
        headers: { "User-Agent": "Mozilla/5.0" }
      });

      if (!res.data || res.data.length < 1000) {
        return reply("❌ Failed to create image. Try again.");
      }

      await sock.sendMessage(from, {
        image: Buffer.from(res.data),
        caption:
          `🎨 *IMAGE CREATED*\n\n` +
          `Prompt: ${prompt}\n\n` +
          `To create another:\n.imagecreation ${prompt}\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[IMAGECREATION ERROR]", e);
      return reply("❌ Failed to create image. Try again with another prompt.");
    }
  }
};
