"use strict";
// Commands/download/tgsticker.js - .tgsticker <pack link> - REAL
// .tgsticker https://t.me/addstickers/PackName = download 10 stickers
// .tgsticker more = next 10
// Static .webp = send as WhatsApp sticker. Animated .tgs = send as document (WhatsApp no support .tgs sticker)

const axios = require("axios");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml",
};

const SESSIONS = new Map(); // from -> { pack, stickers: [], offset }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function parsePack(input) {
  // https://t.me/addstickers/PackName
  const m = input.match(/addstickers\/([A-Za-z0-9_]+)/);
  if (m) return m[1];
  // Just pack name: BaddiePack
  const m2 = input.match(/^([A-Za-z0-9_]+)$/);
  if (m2) return m2[1];
  return null;
}

async function fetchPackStickers(packName) {
  // 1. Scrape t.me/addstickers page
  const url = `https://t.me/addstickers/${packName}`;
  const r = await axios.get(url, { timeout: 30000, headers: HEADERS });
  const html = String(r.data || "");

  // Pack title
  const titleMatch = html.match(/<div class="tgme_page_title[^>]*>([^<]+)<\/div>/) || html.match(/property="og:title"\s+content="([^"]+)"/);
  const title = titleMatch ? titleMatch[1].trim() : packName;

  // Sticker images: Telegram CDN - .webp, .png, .tgs, .webm
  // Page contains: https://.../stickers/...webp and data-src
  const urls = [];
  const regex = /https:\/\/[^"\\'\s]+\.(?:webp|png|tgs|webm)(?:\?[^"\\'\s]*)?/g;
  const matches = [...html.matchAll(regex)].map(m => m[0].replace(/&amp;/g, "&"));
  for (const u of matches) {
    if (!urls.includes(u)) urls.push(u);
  }

  // Also try og:image for cover
  if (!urls.length) throw new Error("Pack not found or empty - check pack name, make sure pack na public");

  return { title, stickers: urls };
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 16 * 1024 * 1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 1000) throw new Error("Sticker too small");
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
      const isLast = (i === batch.length - 1);

      if (url.includes(".tgs")) {
        // Animated Telegram sticker - WhatsApp no support .tgs as sticker, send as document
        await sock.sendMessage(from, {
          document: buf,
          mimetype: "application/x-tgsticker",
          fileName: `${session.pack}-${num}.tgs`,
          caption: isLast ? `🎭 *${session.pack} - Sticker ${num} (Animated .tgs)*\n\nThis one na Telegram animated sticker. WhatsApp no fit use .tgs as sticker. Open for Telegram.\n\nDone ✅ — 10 sent.\nWant more? *.tgsticker more*` : `🎭 *${session.pack} - Sticker ${num} (Animated .tgs)*`
        }, { quoted: m });
      } else if (url.includes(".webm")) {
        await sock.sendMessage(from, {
          video: buf, mimetype: "video/webm",
          caption: `🎭 *${session.pack} - Sticker ${num} (Video)*`
        }, { quoted: m });
      } else {
        // Static .webp / .png - send as WhatsApp sticker
        await sock.sendMessage(from, { sticker: buf }, { quoted: m });
        if (isLast) {
          await sock.sendMessage(from, { text: `🎭 *${session.pack} - Sticker ${num} ✅*\n\nDone ✅ — 10 stickers sent.\nWant more?\nType: *.tgsticker more*\n\n🏢 FACELESS TECH` }, { quoted: m });
        }
      }
      sent++;
      session.offset++;
      await sleep(600);
    } catch (e) {
      console.log("[TG STICKER fail]", url.slice(0, 60), e.message);
      session.offset++;
      continue;
    }
  }
  if (!sent) await sock.sendMessage(from, { text: `❌ All stickers fail to load. Try again:\n.tgsticker ${session.pack}` }, { quoted: m });
}

module.exports = {
  name: "tgsticker",
  aliases: ["tgstickers", "stickerpack", "tgpack", "tgs"],
  desc: "Download Telegram sticker pack - 10 at a time",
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

    if (!input) {
      return reply(
        `🎭 *TELEGRAM STICKER PACK DOWNLOAD*\n\n` +
        `*How to get link:*\n` +
        `Telegram > Open any sticker > Tap pack name > Share > Copy Link\n\n` +
        `*Usage:*\n` +
        `.tgsticker https://t.me/addstickers/BaddiePack\n` +
        `.tgsticker BaddiePack\n\n` +
        `*Next 10:*\n` +
        `.tgsticker more\n\n` +
        `Static stickers = send as WhatsApp sticker ✅\n` +
        `Animated .tgs = send as document (WhatsApp no support .tgs)`
      );
    }

    try {
      // MORE
      if (["more", "done", "next"].includes(lower)) {
        const s = SESSIONS.get(from);
        if (!s) return reply(`❌ No last pack.\n\nFirst do:\n.tgsticker https://t.me/addstickers/PackName`);
        await reply(`🔎 Sending next 10 stickers for *${s.pack}*...`);
        return sendBatch(sock, from, m, s);
      }

      const pack = parsePack(input);
      if (!pack) {
        return reply(
          `❌ That no be sticker pack link.\n\n` +
          `Use:\n` +
          `.tgsticker https://t.me/addstickers/PackName\n` +
          `.tgsticker PackName`
        );
      }

      await reply(`🔎 Fetching sticker pack: *${pack}*...\nSending first 10...`);
      const { title, stickers } = await fetchPackStickers(pack);
      if (!stickers.length) return reply(`❌ Pack *${pack}* empty or not found.`);

      await reply(`🎭 *Pack: ${title}*\n📦 Total found: ${stickers.length} stickers\nSending first 10...`);

      const session = { pack, stickers, offset: 0, time: Date.now() };
      SESSIONS.set(from, session);
      return sendBatch(sock, from, m, session);

    } catch (e) {
      console.error("[TG STICKER ERROR]", e);
      return reply(
        `❌ Sticker pack download failed.\n\n` +
        `${String(e.message || "").slice(0, 250)}\n\n` +
        `Check:\n` +
        `• Link correct? .tgsticker https://t.me/addstickers/PackName\n` +
        `• Pack na public? Private pack no go download\n` +
        `• Try again in 1 min`
      );
    }
  }
};
