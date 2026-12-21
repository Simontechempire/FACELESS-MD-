"use strict";
// ============================================================
// Commands/sticker.js - FACELESS X MD - FIXED - VIEWABLE STICKERS
// FIX: EVERY sticker -> ffmpeg -> REAL WebP 512x512
// Before: JPG/PNG sent as sticker = "invalid, can't view"
// After: WebP verified (RIFF....WEBP) before send
// ============================================================

const axios = require("axios");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

let FFMPEG = "ffmpeg";
try {
  const s = require("ffmpeg-static");
  if (s && fs.existsSync(s)) { try { fs.chmodSync(s, 0o755); } catch {} FFMPEG = s; }
} catch {}

function runFFmpeg(args) {
  return new Promise((res, rej) => {
    const c = spawn(FFMPEG, args, { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] });
    let err = "";
    const timer = setTimeout(() => { c.kill("SIGKILL"); rej(new Error("FFmpeg timeout")); }, 30000);
    c.stderr.on("data", d => { err += d.toString(); if (err.length > 8000) err = err.slice(-8000); });
    c.on("error", e => { clearTimeout(timer); rej(e); });
    c.on("close", code => { clearTimeout(timer); code === 0 ? res(true) : rej(new Error(err.slice(-500) || `FFmpeg ${code}`)); });
  });
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
  return Buffer.from(r.data);
}

// FIXED: Any image/video buffer -> REAL WebP sticker
async function toWebPSticker(buf, isVideo = false) {
  const tmp = os.tmpdir();
  const inP = path.join(tmp, `stk_${Date.now()}_${Math.random().toString(36).slice(2)}.input`);
  const outP = path.join(tmp, `stk_${Date.now()}_${Math.random().toString(36).slice(2)}.webp`);
  fs.writeFileSync(inP, buf);
  try {
    if (isVideo) {
      await runFFmpeg(["-y", "-i", inP, "-t", "8", "-an", "-vf", "fps=12,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=yuva420p", "-c:v", "libwebp", "-quality", "70", "-compression_level", "4", "-loop", "0", outP]);
    } else {
      await runFFmpeg(["-y", "-i", inP, "-frames:v", "1", "-vf", "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba", "-c:v", "libwebp", "-quality", "85", "-compression_level", "6", outP]);
    }
    const webp = fs.readFileSync(outP);
    // VERIFY: Must be real WebP, else WhatsApp go say invalid
    if (webp.length < 100) throw new Error("Sticker empty");
    if (webp.toString("ascii", 0, 4) !== "RIFF" || webp.toString("ascii", 8, 12) !== "WEBP") throw new Error("Not WebP - conversion failed");
    return webp;
  } finally { for (const p of [inP, outP]) { try { fs.unlinkSync(p); } catch {} } }
}

async function sendWebPSticker(sock, from, m, buf, isVideo = false) {
  const webp = await toWebPSticker(buf, isVideo);
  return await sock.sendMessage(from, { sticker: webp }, { quoted: m });
}

module.exports = {
  name: "sticker",
  aliases: ["stk", "stickers"],
  desc: "Stickers - reply image = sticker + 30 sticker search - all viewable WebP",
  category: "Media",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    const ctx = m.message?.extendedTextMessage?.contextInfo || {};

    // Helper: convert replied / own image/video
    async function convertAttached() {
      let target = null, isVideo = false;
      const q = ctx.quotedMessage;
      if (m.message?.imageMessage) target = m;
      else if (q?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q };
      else if (m.message?.videoMessage) { target = m; isVideo = true; }
      else if (q?.videoMessage) { target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q }; isVideo = true; }
      else if (q?.stickerMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: q };
      else if (m.message?.stickerMessage) target = m;
      if (!target) return false;
      const buf = Buffer.from(await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage }));
      await sendWebPSticker(sock, from, m, buf, isVideo);
      return true;
    }

    if (!args.length) {
      const done = await convertAttached().catch(() => false);
      if (done) return;
      return reply(`😎 *STICKER*\n\nReply to image/video with .sticker\nOr: .sticker cat / dog / anime / meme / happy ...\nType .sticker list for all 30`);
    }

    const sub = (args[0] || "list").toLowerCase();
    const list = `😎 *STICKER - 30*\n\n1. .sticker - Reply to image = sticker\n2. .sticker meme\n3. .sticker cat\n4. .sticker dog\n5. .sticker anime\n6. .sticker waifu\n7. .sticker happy\n8. .sticker sad\n9. .sticker love\n10. .sticker angry\n11. .sticker laugh\n12. .sticker cry\n13. .sticker hug\n14. .sticker pat\n15. .sticker dance\n16. .sticker hello\n17. .sticker bye\n18. .sticker goodmorning\n19. .sticker goodnight\n20. .sticker birthday\n21. .sticker congratulations\n22. .sticker thankyou\n23. .sticker sorry\n24. .sticker funny\n25. .sticker cool\n26. .sticker fire\n27. .sticker crown\n28. .sticker flower\n29. .sticker food\n30. .sticker random`;
    if (sub === "list" || sub === "help") return reply(list);

    try {
      // FIXED: Every URL -> fetch -> toWebP -> send. No more raw JPG as sticker.
      const sendFromUrl = async (url) => {
        const buf = await fetchBuffer(url);
        return await sendWebPSticker(sock, from, m, buf, false);
      };
      // Picsum returns JPG - must convert too. Use picsum with seed so e no return same image.
      const sendFromPicsum = async (query) => {
        const buf = await fetchBuffer(`https://picsum.photos/512/512?random=${encodeURIComponent(query + Date.now())}`);
        return await sendWebPSticker(sock, from, m, buf, false);
      };

      const stickerMap = {
        meme: async () => { const r = await axios.get("https://meme-api.com/gimme", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        cat: async () => { const r = await axios.get("https://api.thecatapi.com/v1/images/search", { timeout: 15000 }); return await sendFromUrl(r.data[0].url); },
        dog: async () => { const r = await axios.get("https://dog.ceo/api/breeds/image/random", { timeout: 15000 }); return await sendFromUrl(r.data.message); },
        anime: async () => { const r = await axios.get("https://api.waifu.pics/sfw/waifu", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        waifu: async () => { const r = await axios.get("https://api.waifu.pics/sfw/waifu", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        happy: async () => sendFromPicsum("happy"),
        sad: async () => sendFromPicsum("sad"),
        love: async () => sendFromPicsum("love"),
        angry: async () => sendFromPicsum("angry"),
        laugh: async () => sendFromPicsum("laugh"),
        cry: async () => sendFromPicsum("cry"),
        hug: async () => { const r = await axios.get("https://api.waifu.pics/sfw/hug", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        pat: async () => { const r = await axios.get("https://api.waifu.pics/sfw/pat", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        dance: async () => { const r = await axios.get("https://api.waifu.pics/sfw/dance", { timeout: 15000 }); return await sendFromUrl(r.data.url); },
        hello: async () => sendFromPicsum("hello"),
        bye: async () => sendFromPicsum("bye"),
        goodmorning: async () => sendFromPicsum("morning"),
        goodnight: async () => sendFromPicsum("night"),
        birthday: async () => sendFromPicsum("birthday"),
        congratulations: async () => sendFromPicsum("celebration"),
        thankyou: async () => sendFromPicsum("thanks"),
        sorry: async () => sendFromPicsum("sorry"),
        funny: async () => sendFromPicsum("funny"),
        cool: async () => sendFromPicsum("cool"),
        fire: async () => sendFromPicsum("fire"),
        crown: async () => sendFromPicsum("crown"),
        flower: async () => sendFromPicsum("flower"),
        food: async () => sendFromPicsum("food"),
        random: async () => sendFromPicsum("random"),
      };

      if (stickerMap[sub]) {
        await reply("⏳ Making sticker...");
        return await stickerMap[sub]();
      }

      // Fallback: unknown word + reply to image = convert
      const done = await convertAttached().catch(() => false);
      if (done) return;
      return reply(`❌ Unknown sticker.\n${list}\n\nOr reply to an image with .sticker`);
    } catch (e) {
      console.log("[STICKER ERROR]", e.message);
      return reply(`❌ Sticker error: ${e.message.slice(0, 200)}`);
    }
  }
};
