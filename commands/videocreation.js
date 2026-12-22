"use strict";
// Commands/ai/videocreation.js - .videocreation cat dancing - FREE, NO API KEY
// NO Replicate, NO free trial, NO VIDEO_API_KEY needed
// How: AI Image (Pollinations free) -> FFmpeg Ken Burns zoom -> Real .mp4

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

let FFMPEG = "ffmpeg";
try {
  const s = require("ffmpeg-static");
  if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG = s; }
} catch {}

function runFFmpeg(args) {
  return new Promise((res, rej) => {
    const c = spawn(FFMPEG, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 90000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 4000) err = err.slice(-4000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-400) || `FFmpeg ${code}`)); });
  });
}

function enhancePrompt(prompt) {
  const p = prompt.trim();
  if (p.length > 60) return p;
  return `${p}, highly detailed, sharp focus, ultra clear, cinematic, vivid colors, professional, 4k, no blur, dynamic scene`;
}

module.exports = {
  name: "videocreation",
  aliases: ["video", "createvideo", "genvideo", "aivideo", "makevideo"],
  desc: "Create video FREE - No API key needed",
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
        `🎬 *VIDEO CREATION - FREE, NO API*\n\n` +
        `Create real video with prompt, no key needed:\n\n` +
        `.videocreation cat dancing\n` +
        `.video boy playing football in Lagos\n` +
        `.video beautiful girl walking on beach\n` +
        `.video car driving for night road\n\n` +
        `Bot go generate image + turn am to video (6 sec).\n` +
        `E go take ~30 sec, no 1-3 mins again.`
      );
    }

    const tmp = os.tmpdir();
    const imgP = path.join(tmp, `vid_img_${Date.now()}.jpg`);
    const outP = path.join(tmp, `vid_out_${Date.now()}.mp4`);

    try {
      await reply(`🎬 Creating FREE video for: *${prompt}*\n\n⏳ Generating image → turning to video... wait ~30 sec`);

      // 1. FREE AI IMAGE - Pollinations, no key
      const enhanced = enhancePrompt(prompt);
      const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(enhanced)}?width=1280&height=720&seed=${Math.floor(Math.random()*999999)}&nologo=true&enhance=true&model=flux`;
      console.log("[VIDEOCREATION] Image URL:", imageUrl.slice(0,150));

      const imgRes = await axios.get(imageUrl, {
        responseType: "arraybuffer",
        timeout: 90000,
        maxContentLength: 20*1024*1024,
        headers: { "User-Agent": "Mozilla/5.0" }
      });
      const imgBuf = Buffer.from(imgRes.data);
      if (imgBuf.length < 20000) throw new Error("Image too small / blurry, try again");
      fs.writeFileSync(imgP, imgBuf);
      console.log(`[VIDEOCREATION] Image OK ${(imgBuf.length/1024).toFixed(0)}KB`);

      // 2. IMAGE -> REAL VIDEO - FFmpeg Ken Burns zoom, 6 sec, 1280x720
      // zoompan: slow zoom in + slight pan, yuv420p for WhatsApp
      await runFFmpeg([
        "-y", "-loop", "1", "-i", imgP,
        "-vf", "scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,zoompan=z='min(zoom+0.0015,1.5)':d=180:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1280x720:fps=30,format=yuv420p",
        "-t", "6",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-r", "30",
        outP
      ]);

      if (!fs.existsSync(outP)) throw new Error("FFmpeg no output");
      const videoBuf = fs.readFileSync(outP);
      console.log(`[VIDEOCREATION] Video OK ${(videoBuf.length/1024/1024).toFixed(2)}MB`);
      if (videoBuf.length < 20000) throw new Error("Video too small");

      // 3. SEND REAL VIDEO FILE
      await sock.sendMessage(from, {
        video: videoBuf,
        mimetype: "video/mp4",
        fileName: `${prompt.slice(0, 30).replace(/[<>:"/\\|?*]/g, "")}.mp4`,
        caption: `🎬 *VIDEO CREATED - FREE*\n\nPrompt: ${prompt}\nDuration: 6 sec | 1280x720 HD\n\nNo API key needed ✅\n🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[VIDEOCREATION ERROR]", e);
      return reply(`❌ Failed to create video.\n\n${String(e.message||"").slice(0,250)}\n\nTry again with more details:\n.videocreation a cat dancing in Lagos street, sunny day`);
    } finally {
      for (const p of [imgP, outP]) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} }
    }
  }
};
