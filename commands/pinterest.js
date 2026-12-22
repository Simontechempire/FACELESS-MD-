"use strict";
// Commands/pinterest.js - FACELESS X MD - REAL PINTEREST - 10 PFP - FIXED PINK PLACEHOLDER
// .pinterest girl baddies = send 10 real pfp
// .pinterest more = next 10, no repeat
// FIX: Rejects pink placeholder by checking image pixels, not just URL

const axios = require("axios");
const sharp = require("sharp");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
};

const SESSIONS = new Map();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// FIX: Only real Pinterest CDN images. Siputzx / Vreden return pink placeholders, so we ignore their URLs
// and only keep i.pinimg.com URLs.
function cleanPinImg(u) {
  if (!u) return null;
  if (!/i\.pinimg\.com/i.test(u)) return null;
  return u.replace("/236x/", "/736x/").replace("/474x/", "/736x/").replace("/564x/", "/736x/").replace("/170x/", "/736x/");
}

// FIX: Check image pixels - pink placeholder = solid pink, very low variation
async function isPinkPlaceholder(buf) {
  try {
    const { data, info } = await sharp(buf).resize(50, 50, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
    if (info.width < 10 || info.height < 10) return true;
    let rSum = 0, gSum = 0, bSum = 0;
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
    const channels = info.channels;
    for (let i = 0; i < data.length; i += channels) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      rSum += r; gSum += g; bSum += b;
      if (r < rMin) rMin = r; if (r > rMax) rMax = r;
      if (g < gMin) gMin = g; if (g > gMax) gMax = g;
      if (b < bMin) bMin = b; if (b > bMax) bMax = b;
    }
    const total = data.length / channels;
    const rAvg = rSum / total, gAvg = gSum / total, bAvg = bSum / total;
    const variation = (rMax - rMin) + (gMax - gMin) + (bMax - bMin);
    // Pink placeholder: R high, G low-medium, B medium, and almost no variation (solid color)
    // Real pfp has high variation because it has face, hair, background, etc.
    const isPink = rAvg > 180 && gAvg < 160 && bAvg > 120 && bAvg < 220 && rAvg > gAvg + 40;
    if (isPink && variation < 120) return true;
    // Also: solid any-color placeholder (all one color) - variation very low
    if (variation < 30) return true;
    return false;
  } catch {
    return false; // If sharp fails, do not reject - let it send
  }
}

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 30 * 1024 * 1024, headers: HEADERS });
  const ct = String(r.headers["content-type"] || "");
  if (!ct.startsWith("image/")) throw new Error("Not image");
  const buf = Buffer.from(r.data);
  if (buf.length < 15000) throw new Error("Image too small - placeholder rejected");
  // FIX: Real pink check - check pixels
  if (await isPinkPlaceholder(buf)) throw new Error("Pink placeholder rejected");
  return buf;
}

function isPinterestLink(text) { return /pinterest\.com|pin\.it|pinterest\./i.test(text); }

async function searchPinterest(query) {
  let all = [];
  const add = (arr) => {
    for (const x of arr || []) {
      const u = cleanPinImg(typeof x === "string" ? x : x.image || x.url || x.src || x.media || x.download);
      if (u && u.startsWith("http") && !all.includes(u)) all.push(u);
    }
  };

  // 1. Direct Pinterest search - MOST ACCURATE, do this FIRST now
  try {
    const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    const matches = [...html.matchAll(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/g)].map(m => m[0]);
    add([...new Set(matches)]);
  } catch (e) { console.log("[PIN Direct fail]", e.message.slice(0, 60)); }

  // 2. Siputzx - only keep i.pinimg.com URLs, ignore its pink placeholders
  if (all.length < 20) {
    try {
      const r = await axios.get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
      const data = r.data?.data || r.data?.result || r.data;
      const arr = Array.isArray(data) ? data : data?.pins || data?.results || [];
      add(arr);
    } catch (e) { console.log("[PIN Siputzx fail]", e.message.slice(0, 60)); }
  }

  // 3. Vreden - same, only pinimg URLs
  if (all.length < 20) {
    try {
      const r = await axios.get(`https://api.vreden.my.id/api/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
      const data = r.data?.result || r.data?.data || r.data;
      add(Array.isArray(data) ? data : []);
    } catch (e) { console.log("[PIN Vreden fail]", e.message.slice(0, 60)); }
  }

  // 4. Variation if still <10
  if (all.length < 10) {
    try {
      const q2 = query + " pfp";
      const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q2)}`, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
      const html = String(r.data || "");
      const matches = [...html.matchAll(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/g)].map(m => m[0]);
      add([...new Set(matches)]);
    } catch {}
  }

  return [...new Set(all)];
}

async function sendBatch(sock, from, m, session) {
  const batch = session.images.slice(session.offset, session.offset + 10);
  if (!batch.length) {
    await sock.sendMessage(from, { text: `❌ No more pfp for *${session.query}* for now.\n\nTry new search:\n.pinterest ${session.query} aesthetic` }, { quoted: m });
    return;
  }

  let sent = 0;
  for (let i = 0; i < batch.length; i++) {
    const url = batch[i];
    try {
      const buf = await fetchBuffer(url);
      const num = session.offset + i + 1;
      const isLast = (i === batch.length - 1);
      await sock.sendMessage(from, {
        image: buf,
        caption: isLast
          ? `📌 *${session.query} - PFP ${num}* ✅\n\nDone ✅ — 10 pfp sent.\nWant more?\nType: *.pinterest more*\nOr reply *DONE* to this message\n\n🏢 FACELESS TECH`
          : `📌 *${session.query} - PFP ${num}*`
      }, { quoted: m });
      sent++;
      session.offset++;
      await sleep(600);
    } catch (e) {
      console.log("[PIN send fail - skipped pink/placeholder]", url.slice(0, 60), e.message);
      session.offset++; // Skip bad / pink / placeholder, no repeat
      continue;
    }
  }

  if (sent === 0) {
    await sock.sendMessage(from, { text: `❌ All images for *${session.query}* were pink placeholders or failed to load. Try again:\n.pinterest ${session.query}` }, { quoted: m });
  }
}

module.exports = {
  name: "pinterest",
  aliases: ["pin", "pinterestdl", "pindl", "pindownload", "pfp"],
  desc: "Real Pinterest - 10 pfp at once, more on reply - No pink placeholder",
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
        `📌 *PINTEREST - 10 PFP REAL*\n\n` +
        `*Send 10:*\n` +
        `.pinterest girl baddies\n` +
        `.pinterest baddie pfp\n` +
        `.pinterest Lagos fashion\n\n` +
        `*Send next 10:*\n` +
        `.pinterest more\n` +
        `.pinterest done\n` +
        `.pinterest next\n\n` +
        `*By Link (1 pin):*\n` +
        `.pinterest https://pin.it/xxxx`
      );
    }

    try {
      if (["more", "done", "next", "more pfp", "send me more"].includes(lower)) {
        const session = SESSIONS.get(from);
        if (!session || !session.images.length) {
          return reply(`❌ No last search found.\n\nFirst do:\n.pinterest girl baddies\nThen:\n.pinterest more`);
        }
        if (Date.now() - session.time > 30 * 60 * 1000) {
          SESSIONS.delete(from);
          return reply(`⏰ Session expired (30 min).\n\nDo again:\n.pinterest ${session.query}`);
        }
        session.time = Date.now();
        await reply(`🔎 Sending next 10 for *${session.query}*...`);
        return sendBatch(sock, from, m, session);
      }

      if (isPinterestLink(input) || input.startsWith("http")) {
        if (!isPinterestLink(input)) return reply("❌ That link is not Pinterest.\n\nUse:\n.pinterest https://pin.it/xxxx\nOr:\n.pinterest girl baddies");
        await reply(`📌 Downloading Pinterest pin...`);
        try {
          const r = await axios.get(input, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
          const html = String(r.data || "");
          const og = html.match(/property="og:image"\s+content="([^"]+)"/);
          if (og && og[1]) {
            const cleaned = cleanPinImg(og[1].replace(/&amp;/g, "&"));
            if (!cleaned) throw new Error("Not a pinimg image");
            const buf = await fetchBuffer(cleaned);
            return sock.sendMessage(from, { image: buf, caption: `📌 *PINTEREST PIN*\n🔗 ${input}\n\n🏢 FACELESS TECH` }, { quoted: m });
          }
        } catch (e) { console.log("[PIN link fail]", e.message); }
        return reply("❌ Could not download that pin. Try search:\n.pinterest girl baddies");
      }

      await reply(`🔎 Searching Pinterest for: *${input}*...\nSending 10 real pfp...`);
      const images = await searchPinterest(input);
      if (!images.length) return reply(`❌ No image found for *${input}*.\nTry:\n.pinterest baddie pfp\n.pinterest girl aesthetic`);

      const session = { query: input, images, offset: 0, time: Date.now() };
      SESSIONS.set(from, session);
      return sendBatch(sock, from, m, session);

    } catch (e) {
      console.error("[PINTEREST ERROR]", e);
      return reply(`❌ Pinterest failed.\n\n${String(e.message || "").slice(0, 300)}\n\nTry:\n.pinterest ${input}`);
    }
  }
};
