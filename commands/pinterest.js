"use strict";
// Commands/pinterest.js - FACELESS X MD - REAL PINTEREST DOWNLOAD
// .pinterest <search> = search + download image
// .pinterest <link> = download from pin link
// No fake, no direct URL only - real Pinterest API + fallback

const axios = require("axios");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
};

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 30*1024*1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (!buf.length || buf.length < 5000) throw new Error("Image too small");
  return buf;
}

function isPinterestLink(text) {
  return /pinterest\.com|pin\.it|pinterest\./i.test(text);
}

function extractPinId(url) {
  const m = String(url).match(/pin\/(\d+)/);
  if (m) return m[1];
  return null;
}

// ===== 1. SEARCH - Try 3 real APIs =====
async function searchPinterest(query) {
  const errors = [];

  // API 1: Siputzx - returns array of images
  try {
    const r = await axios.get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
    const data = r.data?.data || r.data?.result || r.data;
    const arr = Array.isArray(data) ? data : data?.pins || data?.results || [];
    if (arr.length) {
      const out = arr.map(x => typeof x === "string" ? x : x.image || x.url || x.src || x.media).filter(Boolean);
      if (out.length) return { images: out.slice(0, 5), source: "Pinterest Search" };
    }
  } catch (e) { errors.push("Siputzx: " + e.message.slice(0,60)); }

  // API 2: Vreden
  try {
    const r = await axios.get(`https://api.vreden.my.id/api/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
    const data = r.data?.result || r.data?.data || r.data;
    const arr = Array.isArray(data) ? data : [];
    if (arr.length) {
      const out = arr.map(x => typeof x === "string" ? x : x.image || x.url || x.download || x.src).filter(Boolean);
      if (out.length) return { images: out.slice(0, 5), source: "Pinterest Search" };
    }
  } catch (e) { errors.push("Vreden: " + e.message.slice(0,60)); }

  // API 3: Direct Pinterest search page scrape - get orig images
  try {
    const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    // Pinterest stores images as https://i.pinimg.com/736x/...
    const matches = [...html.matchAll(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/g)].map(m => m[0]);
    const unique = [...new Set(matches)].map(u => u.replace("/236x/", "/736x/").replace("/474x/", "/736x/").replace("/564x/", "/736x/"));
    if (unique.length) return { images: unique.slice(0, 5), source: "Pinterest Direct" };
  } catch (e) { errors.push("Direct: " + e.message.slice(0,60)); }

  throw new Error("Search failed: " + errors.join(" | "));
}

// ===== 2. DOWNLOAD FROM LINK - Real pin =====
async function downloadFromLink(url) {
  const errors = [];

  // API 1: Vreden pin download
  try {
    const r = await axios.get(`https://api.vreden.my.id/api/pin?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
    const d = r.data?.result || r.data?.data || r.data;
    const img = d?.image || d?.url || d?.download || (typeof d === "string" ? d : null);
    if (img && img.startsWith("http")) return { imageUrl: img, title: d?.title || "Pinterest Pin", source: "Vreden" };
  } catch (e) { errors.push("Vreden: " + e.message.slice(0,60)); }

  // API 2: Siputzx pin
  try {
    const r = await axios.get(`https://api.siputzx.my.id/api/d/pinterest?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
    const d = r.data?.data || r.data?.result || r.data;
    const img = d?.image || d?.url || d?.download || (typeof d === "string" ? d : null);
    if (img && img.startsWith("http")) return { imageUrl: img, title: d?.title || "Pinterest Pin", source: "Siputzx" };
  } catch (e) { errors.push("Siputzx: " + e.message.slice(0,60)); }

  // API 3: Resolve pin.it short link + scrape pin page
  try {
    let finalUrl = url;
    // Follow pin.it redirect
    try {
      const head = await axios.get(url, { timeout: 15000, headers: HEADERS, maxRedirects: 5 });
      if (head.request?.res?.responseUrl) finalUrl = head.request.res.responseUrl;
    } catch {}
    const r = await axios.get(finalUrl, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    // og:image is the real pin image
    const og = html.match(/property="og:image"\s+content="([^"]+)"/) || html.match(/"og:image"\s*:\s*"([^"]+)"/);
    if (og && og[1]) {
      let img = og[1].replace(/&amp;/g, "&").replace("/236x/", "/736x/").replace("/474x/", "/736x/");
      const titleMatch = html.match(/property="og:title"\s+content="([^"]+)"/);
      return { imageUrl: img, title: titleMatch ? titleMatch[1] : "Pinterest Pin", source: "Direct" };
    }
    const pinimg = html.match(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/);
    if (pinimg) return { imageUrl: pinimg[0].replace("/236x/", "/736x/"), title: "Pinterest Pin", source: "Direct" };
  } catch (e) { errors.push("Direct: " + e.message.slice(0,60)); }

  throw new Error("Pin download failed: " + errors.join(" | "));
}

module.exports = {
  name: "pinterest",
  aliases: ["pin", "pinterestdl", "pindl", "pindownload"],
  desc: "Real Pinterest download - search or link",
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

    if (!input) {
      return reply(
        `📌 *PINTEREST DOWNLOAD - REAL*\n\n` +
        `*By Name (search):*\n` +
        `.pinterest girl baddies\n` +
        `.pinterest Lagos fashion\n` +
        `.pinterest cute cat\n` +
        `.pinterest anime girl\n\n` +
        `*By Link:*\n` +
        `.pinterest https://pin.it/xxxx\n` +
        `.pinterest https://www.pinterest.com/pin/123456/\n\n` +
        `Bot go download real image, no fake.`
      );
    }

    try {
      // ===== MODE 1: LINK =====
      if (isPinterestLink(input) || input.startsWith("http")) {
        if (!isPinterestLink(input)) return reply("❌ That link no be Pinterest link.\n\nUse:\n.pinterest https://pin.it/xxxx\nOr search:\n.pinterest girl baddies");
        await reply(`📌 Downloading Pinterest pin...\n🔗 ${input}`);
        const pin = await downloadFromLink(input);
        const buf = await fetchBuffer(pin.imageUrl);
        return sock.sendMessage(from, {
          image: buf,
          caption: `📌 *PINTEREST DOWNLOADED*\n\n📝 Title: ${pin.title}\n🔗 Link: ${input}\n🌐 Via: ${pin.source}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      }

      // ===== MODE 2: SEARCH BY NAME =====
      await reply(`🔎 Searching Pinterest for: *${input}*...`);
      const result = await searchPinterest(input);
      if (!result.images.length) return reply("❌ No image found for that search. Try another word.");

      // Send first image as main, plus count
      // If user want more, they can do .pinterest <name> again for next random
      const pick = result.images[Math.floor(Math.random() * Math.min(result.images.length, 5))];
      const buf = await fetchBuffer(pick);

      await sock.sendMessage(from, {
        image: buf,
        caption:
          `📌 *PINTEREST - ${input}*\n\n` +
          `Found: ${result.images.length} images\n` +
          `Showing: 1 random\n` +
          `Run again for another one 👇\n` +
          `.pinterest ${input}\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[PINTEREST ERROR]", e);
      return reply(`❌ Pinterest download failed.\n\n${String(e.message || "").slice(0, 300)}\n\nTry:\n.pinterest ${input}\nOr send correct pin link.`);
    }
  }
};
