"use strict";
// Commands/pinterest.js - PINTEREST LINK DOWNLOAD - REAL
// .pinterest https://pin.it/xxxx = download that exact pin, real image
// .pinterest https://www.pinterest.com/pin/123/ = same
// .pinterest girl baddies = search 10 pfp
// .pinterest more = next 10

const axios = require("axios");
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
};
const SESSIONS = new Map();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 30 * 1024 * 1024, headers: HEADERS });
  if (!String(r.headers["content-type"] || "").startsWith("image/")) throw new Error("Not image");
  const buf = Buffer.from(r.data);
  if (buf.length < 15000) throw new Error("Image too small - placeholder rejected");
  return buf;
}
function isPinterestLink(t) { return /pinterest\.com|pin\.it/i.test(t); }
function cleanPinImg(u) {
  if (!u) return null;
  return u.replace(/&amp;/g, "&").replace("/236x/", "/736x/").replace("/474x/", "/736x/").replace("/564x/", "/736x/");
}

// ===== LINK DOWNLOAD - 3 ways, pin.it redirect fixed =====
async function downloadFromLink(inputUrl) {
  let url = inputUrl.trim();
  const errors = [];

  // 1. Follow pin.it redirect to real pin URL
  try {
    const r = await axios.get(url, { timeout: 20000, headers: HEADERS, maxRedirects: 10 });
    // axios follows redirect, r.request.res.responseUrl = final URL
    const final = r.request?.res?.responseUrl || r.request?.responseURL || url;
    if (final && final.includes("pinterest.com")) url = final;
    console.log("[PIN LINK] Final URL:", url);
  } catch (e) { console.log("[PIN LINK redirect fail]", e.message.slice(0, 60)); }

  // 2. API - Vreden
  try {
    const r = await axios.get(`https://api.vreden.my.id/api/pin?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
    const d = r.data?.result || r.data?.data || r.data;
    const img = d?.image || d?.url || d?.download || d?.media;
    if (img && img.startsWith("http")) return { imageUrl: cleanPinImg(img), title: d?.title || "Pinterest Pin", source: "Vreden" };
  } catch (e) { errors.push("Vreden: " + e.message.slice(0, 50)); }

  // 3. API - Siputzx
  try {
    const r = await axios.get(`https://api.siputzx.my.id/api/d/pinterest?url=${encodeURIComponent(url)}`, { timeout: 30000, headers: HEADERS });
    const d = r.data?.data || r.data?.result || r.data;
    const img = d?.image || d?.url || d?.download || (typeof d === "string" ? d : null);
    if (img && img.startsWith("http")) return { imageUrl: cleanPinImg(img), title: d?.title || "Pinterest Pin", source: "Siputzx" };
  } catch (e) { errors.push("Siputzx: " + e.message.slice(0, 50)); }

  // 4. Direct scrape - og:image = real pin image
  try {
    const r = await axios.get(url, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    const og = html.match(/property="og:image"\s+content="([^"]+)"/) || html.match(/"og:image"\s*:\s*"([^"]+)"/);
    if (og && og[1]) {
      const titleMatch = html.match(/property="og:title"\s+content="([^"]+)"/);
      return { imageUrl: cleanPinImg(og[1]), title: titleMatch ? titleMatch[1] : "Pinterest Pin", source: "Direct og:image" };
    }
    const pinimg = html.match(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/);
    if (pinimg) return { imageUrl: cleanPinImg(pinimg[0]), title: "Pinterest Pin", source: "Direct pinimg" };
  } catch (e) { errors.push("Direct: " + e.message.slice(0, 50)); }

  throw new Error("Pin download failed: " + errors.join(" | "));
}

async function searchPinterest(query) {
  let all = [];
  const add = (arr) => {
    for (const x of arr || []) {
      const u = cleanPinImg(typeof x === "string" ? x : x.image || x.url || x.src || x.media);
      if (u && u.startsWith("http") && !all.includes(u)) all.push(u);
    }
  };
  try {
    const r = await axios.get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
    const d = r.data?.data || r.data?.result || r.data;
    add(Array.isArray(d) ? d : d?.pins || d?.results || []);
  } catch {}
  try {
    const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    add([...new Set([...html.matchAll(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/g)].map(m => m[0]))]);
  } catch {}
  return [...new Set(all)];
}

async function sendBatch(sock, from, m, session) {
  const batch = session.images.slice(session.offset, session.offset + 10);
  if (!batch.length) return sock.sendMessage(from, { text: `❌ No more pfp for *${session.query}*.\nTry new search.` }, { quoted: m });
  let sent = 0;
  for (let i = 0; i < batch.length; i++) {
    try {
      const buf = await fetchBuffer(cleanPinImg(batch[i]));
      const num = session.offset + i + 1;
      const isLast = (i === batch.length - 1);
      await sock.sendMessage(from, {
        image: buf,
        caption: isLast ? `📌 *${session.query} - PFP ${num}* ✅\n\nDone ✅ — 10 pfp sent.\nWant more?\nType: *.pinterest more*\n\n🏢 FACELESS TECH` : `📌 *${session.query} - PFP ${num}*`
      }, { quoted: m });
      sent++; session.offset++; await sleep(600);
    } catch { session.offset++; continue; }
  }
  if (!sent) await sock.sendMessage(from, { text: `❌ All images fail. Try again:\n.pinterest ${session.query}` }, { quoted: m });
}

module.exports = {
  name: "pinterest",
  aliases: ["pin", "pindl", "pfp"],
  desc: "Pinterest link download + search 10 pfp",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const input = args.join(" ").trim();
    const lower = input.toLowerCase();
    if (!input) {
      return reply(
        `📌 *PINTEREST DOWNLOAD*\n\n` +
        `*By Link:*\n` +
        `.pinterest https://pin.it/xxxx\n` +
        `.pinterest https://www.pinterest.com/pin/123/\n\n` +
        `*By Search (10 pfp):*\n` +
        `.pinterest girl baddies\n` +
        `.pinterest more`
      );
    }

    try {
      // MORE / DONE
      if (["more", "done", "next"].includes(lower)) {
        const s = SESSIONS.get(from);
        if (!s) return reply(`❌ No last search.\nFirst do:\n.pinterest girl baddies`);
        await reply(`🔎 Sending next 10 for *${s.query}*...`);
        return sendBatch(sock, from, m, s);
      }

      // LINK - must be first, before search
      if (isPinterestLink(input) || input.startsWith("http")) {
        if (!isPinterestLink(input)) return reply(`❌ That link no be Pinterest.\n\nUse:\n.pinterest https://pin.it/xxxx\nOr search:\n.pinterest girl baddies`);
        await reply(`📌 Downloading Pinterest pin...\n🔗 ${input}`);
        const pin = await downloadFromLink(input);
        const buf = await fetchBuffer(pin.imageUrl);
        return sock.sendMessage(from, {
          image: buf,
          caption: `📌 *PINTEREST DOWNLOADED - REAL*\n\n📝 Title: ${pin.title}\n🔗 Link: ${input}\n🌐 Via: ${pin.source}\n\n🏢 FACELESS TECH`
        }, { quoted: m });
      }

      // SEARCH
      await reply(`🔎 Searching Pinterest for: *${input}*...\nSending 10 real pfp...`);
      const images = await searchPinterest(input);
      if (!images.length) return reply(`❌ No image for *${input}*`);
      const session = { query: input, images, offset: 0, time: Date.now() };
      SESSIONS.set(from, session);
      return sendBatch(sock, from, m, session);

    } catch (e) {
      console.error("[PINTEREST ERROR]", e);
      return reply(`❌ Pinterest download failed.\n\n${String(e.message || "").slice(0, 300)}\n\nCheck:\n• Link complete? Copy full pin link from Pinterest app > Share > Copy link\n• Pin na public? Private pin no go download\n• Try search: .pinterest girl baddies`);
    }
  }
};
