"use strict";
// Commands/toimg.js - .toimg - Sticker to Image - FIXED SHARP
// FIX: Old one dey use low quality / wsrv, e blur. Now ffmpeg WebP -> PNG, full quality, no resize down.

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
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 60000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 4000) err = err.slice(-4000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-400) || `FFmpeg ${code}`)); });
  });
}

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

module.exports = {
  name: "toimg",
  aliases: ["tophoto", "topng", "stickertoimg", "toimage"],
  desc: "Convert sticker to sharp image",
  category: "Tools",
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

    // 1. Must be sticker - direct or quoted
    const msg = m?.message || {};
    const ctx = getContext(m);
    const quoted = ctx.quotedMessage || null;
    const quotedSticker = quoted?.stickerMessage;
    const directSticker = msg.stickerMessage;

    if (!quotedSticker && !directSticker) {
      return reply(
        `🖼️ *TO IMAGE*\n\n` +
        `Reply to a sticker + .toimg\n\n` +
        `Example:\n` +
        `> [reply to sticker] .toimg\n\n` +
        `❌ No sticker found.`
      );
    }

    try {
      await reply("⏳ Converting sticker to sharp image...");

      // 2. Download sticker as buffer
      let target;
      if (quotedSticker) {
        target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: { stickerMessage: quotedSticker } };
      } else {
        target = m;
      }

      const buf = await sock.downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
      const stickerBuf = Buffer.from(buf);
      if (!stickerBuf.length) return reply("❌ No fit download sticker.");

      // 3. Convert WebP -> PNG with ffmpeg, FULL quality, no blur
      const tmp = os.tmpdir();
      const inP = path.join(tmp, `toimg_${Date.now()}.webp`);
      const outP = path.join(tmp, `toimg_${Date.now()}.png`);
      fs.writeFileSync(inP, stickerBuf);

      try {
        // -q:v 100 = max quality, no scaling down, keep original size
        await runFFmpeg(["-y", "-i", inP, "-frames:v", "1", "-q:v", "100", "-vf", "format=rgba", outP]);
        const png = fs.readFileSync(outP);
        if (!png.length) throw new Error("Empty PNG");

        await sock.sendMessage(from, {
          image: png,
          caption: `🖼️ *STICKER TO IMAGE - HD*\n\nConverted sharp, no blur ✅\n\n🏢 FACELESS TECH`
        }, { quoted: m });

      } finally {
        for (const p of [inP, outP]) { try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} }
      }

    } catch (e) {
      console.error("[TOIMG ERROR]", e);
      return reply("❌ Failed to convert. Try another sticker.\n\nMake sure you REPLY to sticker + .toimg");
    }
  }
};
