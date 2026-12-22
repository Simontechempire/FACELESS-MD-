"use strict";
// Commands/download/tgsticker.js - .tgsticker - NO TOKEN NEEDED - REAL CDN FILES
// .tgsticker = Faceless package (default)
// .tgsticker https://t.me/addstickers/PackName = that pack
// .tgsticker more = next 10

const axios = require("axios");

const DEFAULT_PACK = "FacelessPackage"; // Change to your exact pack name if different
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml",
};

const SESSIONS = new Map();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function parsePack(input) {
  if (!input) return DEFAULT_PACK;
  const m = input.match(/addstickers\/([A-Za-z0-9_]+)/);
  if (m) return m[1];
  const m2 = input.match(/^([A-Za-z0-9_]+)$/);
  if (m2) return m2[1];
  return null;
}

// REAL, NO TOKEN: Parse only real sticker images from t.me page
async function fetchPackStickers(packName) {
  const url = `https://t.me/addstickers/${packName}`;
  const r = await axios.get(url, { timeout: 30000, headers: HEADERS });
  const html = String(r.data || "");

  if (html.includes("Sticker set not found") || r.status === 404) {
    throw new Error(`Pack ${packName} not found. Check exact name.`);
  }

  const titleMatch = html.match(/<div class="tgme_page_title[^>]*>([^<]+)<\/div>/) || html.match(/property="og:title"\s+content="([^"]+)"/);
  const title = titleMatch ? titleMatch[1].trim() : packName;

  // FIX: Only get <img> inside sticker boxes, not every webp on the page
  // Each sticker on t.me looks like: <div class="tgme_page_sticker"><img src="https://...webp">
  const stickers = [];
  const stickerBlocks = [...html.matchAll(/tgme_page_sticker[^>]*>[\s\S]{0,2000}?<img[^>]+src="([^"]+)"/g)];

  for (const block of stickerBlocks) {
    let src = block[1].replace(/&amp;/g, "&");
    // Telegram serves thumbnails with ?x=... - remove query for full file, keep if needed
    // Do NOT include logo / preview icons - they are not in sticker blocks
    if (src && src.startsWith("http") && !stickers.includes(src)) {
      stickers.push(src);
    }
  }

  // Fallback: If new t.me layout, look for data-src in sticker items
  if (!stickers.length) {
    const fallback = [...html.matchAll(/data-src="(https:\/\/[^"]+\.webp[^"]*)"/g)].map(m => m[1].replace(/&amp;/g, "&"));
    for (const u of fallback) if (!stickers.includes(u)) stickers.push(u);
  }

  if (!stickers.length) throw new Error(`Pack ${packName} found but no sticker images extracted. t.me may have changed layout. Try again in 1 min.`);
  return { title, stickers };
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 16 * 1024 * 1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 500) throw new Error("Sticker too small / empty");
  // Check it is actually an image, not HTML error page
  const head = buf.slice(0, 20).toString("utf8", 0, 20);
  if (head.includes("<html") || head.includes("<!DOCTYPE")) throw new Error("Got HTML page instead of sticker image");
  return buf;
}

async function sendBatch(sock, from, m, session) {
  const batch = session.stickers.slice(session.offset, session.offset + 10);
  if (!batch.length) {
    return sock.sendMessage(from, { text: `❌ No more stickers for *${session.pack}*.\n\nPack done ✅` }, { quoted: m });
  }

  let sent = 0;
  for (let i = 0; i < batch.length; i++) {
    const url = batch[i];
    const num = session.offset + i + 1;
    try {
      const buf = await fetchBuffer(url);

      // .tgs animated - WhatsApp cannot use as sticker, send as document
      if (url.includes(".tgs")) {
        await sock.sendMessage(from, {
          document: buf,
          mimetype: "application/x-tgsticker",
          fileName: `${session.pack}-${num}.tgs`,
          caption: `🎭 *${session.pack} - Sticker ${num} (Animated .tgs)*`
        }, { quoted: m });
      } else if (url.includes(".webm")) {
        await sock.sendMessage(from, { video: buf, mimetype: "video/webm", caption: `🎭 *${session.pack} - Sticker ${num} (Video)*` }, { quoted: m });
      } else {
        // Real static sticker - send as WhatsApp sticker
        await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      sent++;
      session.offset++;
      await sleep(600);
    } catch (e) {
      console.log("[TG STICKER fail]", url.slice(0, 80), e.message);
      session.offset++;
      continue;
    }
  }
  if (sent > 0) {
    await sock.sendMessage(from, { text: `🎭 *${session.pack} - ${sent} stickers sent ✅*\n\nWant more?\nType: *.tgsticker more*\n\n🏢 FACELESS TECH` }, { quoted: m });
  } else {
    await sock.sendMessage(from, { text: `❌ All stickers failed to load. Try again:\n.tgsticker ${session.pack}` }, { quoted: m });
  }
}

module.exports = {
  name: "tgsticker",
  aliases: ["tgstickers", "stickerpack", "tgpack", "tgs", "facelesspack"],
  desc: "Download real Telegram sticker pack - Faceless package - No token",
  category: "Download",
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

    const input = args.join(" ").trim();
    const lower = input.toLowerCase();

    try {
      if (["more", "next"].includes(lower)) {
        const s = SESSIONS.get(from);
        if (!s) return reply(`❌ No last pack.\n\nFirst do:\n.tgsticker`);
        await reply(`🔎 Sending next 10 stickers for *${s.pack}*...`);
        return sendBatch(sock, from, m, s);
      }

      const pack = parsePack(input) || DEFAULT_PACK;
      await reply(`🔎 Fetching REAL pack: *${pack}*...\nSending first 10...`);
      const { title, stickers } = await fetchPackStickers(pack);
      if (!stickers.length) return reply(`❌ Pack *${pack}* empty or not found.`);

      await reply(`🎭 *Pack: ${title}*\n📦 Total found: ${stickers.length} stickers\nSending first 10...`);

      const session = { pack, stickers, offset: 0, time: Date.now() };
      SESSIONS.set(from, session);
      return sendBatch(sock, from, m, session);

    } catch (e) {
      console.error("[TG STICKER ERROR]", e.message);
      return reply(`❌ Sticker pack download failed.\n\n${String(e.message || "").slice(0, 300)}\n\nCheck:\n• Pack name exact? Default is ${DEFAULT_PACK}\n• Pack is public?`);
    }
  }
};
