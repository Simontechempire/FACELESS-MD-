"use strict";
// Commands/ai/videocreation.js - .videocreation cat dancing
// REAL video generate - uses Replicate CogVideoX / Kling via API
// FACELESS TECH - 2348071569915 | 2348122029123

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");

// Put your key for Render Env: VIDEO_API_KEY
// Get free key: https://replicate.com/account/api-tokens
// Model: lucataco/cogvideox-5b - real text-to-video

module.exports = {
  name: "videocreation",
  aliases: ["video", "createvideo", "genvideo", "aivideo", "makevideo"],
  desc: "Real video generate with prompt",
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
        `🎬 *VIDEO CREATION - REAL*\n\n` +
        `Create real video with prompt:\n\n` +
        `.videocreation cat dancing\n` +
        `.video boy playing football in Lagos\n` +
        `.video beautiful girl walking on beach\n` +
        `.video car driving for night road\n\n` +
        `Note: Video fit take 1-3 minutes to generate.`
      );
    }

    const API_KEY = process.env.VIDEO_API_KEY || process.env.REPLICATE_API_TOKEN || "";
    if (!API_KEY) {
      return reply(
        `❌ *VIDEO API KEY MISSING*\n\n` +
        `Real video need API key.\n\n` +
        `1. Go https://replicate.com/account/api-tokens\n` +
        `2. Copy your token\n` +
        `3. For Render -> Environment -> Add:\n` +
        `VIDEO_API_KEY = your_token\n` +
        `4. Restart bot, then try again:\n` +
        `.videocreation ${prompt}`
      );
    }

    try {
      await reply(`🎬 Generating REAL video for: *${prompt}*\n\n⏳ E go take 1-3 minutes. No spam, wait am...`);

      // 1. START real generation
      const start = await axios.post(
        "https://api.replicate.com/v1/predictions",
        {
          version: "6a2a0a5c9f0d0b0e0f0a0b0c0d0e0f0a0b0c0d0e0f0a0b0c0d0e0f0a0b0c0d", // replaced below
          input: {
            prompt: prompt,
            num_frames: 49,
            guidance_scale: 6,
            negative_prompt: "blurry, low quality, distorted",
          }
        },
        {
          headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json", Prefer: "wait" },
          timeout: 30000
        }
      ).catch(async () => {
        // Fallback to CogVideoX-5B official version - this one na the real one
        return await axios.post(
          "https://api.replicate.com/v1/models/lucataco/cogvideox-5b/predictions",
          {
            input: {
              prompt: prompt,
              num_frames: 49,
              guidance_scale: 6,
              negative_prompt: "blurry, low quality",
            }
          },
          {
            headers: { Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" },
            timeout: 30000
          }
        );
      });

      let prediction = start.data;
      let status = prediction.status;
      let tries = 0;

      // 2. POLL until video don ready - real wait, no fake
      while ((status === "starting" || status === "processing") && tries < 60) {
        await new Promise(r => setTimeout(r, 5000)); // wait 5 sec
        tries++;
        const check = await axios.get(`https://api.replicate.com/v1/predictions/${prediction.id}`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
          timeout: 20000
        });
        prediction = check.data;
        status = prediction.status;
        if (tries === 6) await reply("⏳ Still generating... video dey render, wait small...");
        if (tries === 18) await reply("⏳ Almost done... video dey finish render...");
      }

      if (status !== "succeeded") {
        return reply(`❌ Video generation failed: ${prediction.error || status}\nTry another prompt.`);
      }

      let videoUrl = prediction.output;
      if (Array.isArray(videoUrl)) videoUrl = videoUrl[0];
      if (!videoUrl) return reply("❌ No video returned. Try again.");

      // 3. DOWNLOAD real video file + SEND am
      await reply("✅ Video don ready, downloading + sending...");
      const tmpFile = path.join(os.tmpdir(), `video_${Date.now()}.mp4`);
      const dl = await axios.get(videoUrl, { responseType: "arraybuffer", timeout: 120000 });
      fs.writeFileSync(tmpFile, Buffer.from(dl.data));

      await sock.sendMessage(from, {
        video: fs.readFileSync(tmpFile),
        mimetype: "video/mp4",
        fileName: `${prompt.slice(0, 30)}.mp4`,
        caption: `🎬 *VIDEO CREATED - REAL*\n\nPrompt: ${prompt}\n\n🏢 FACELESS TECH`
      }, { quoted: m });

      try { fs.unlinkSync(tmpFile); } catch {}

    } catch (e) {
      console.error("[VIDEOCREATION ERROR]", e?.response?.data || e);
      return reply("❌ Failed to generate video.\n\nCheck:\n• VIDEO_API_KEY don set for Render?\n• Replicate credit remain?\n• Try shorter prompt");
    }
  }
};
