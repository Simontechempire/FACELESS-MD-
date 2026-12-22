"use strict";
// Commands/pinterest.js - FACELESS X MD - REAL PINTEREST - 10 PFP
// .pinterest girl baddies = send 10 real pfp
// .pinterest more / .pinterest done / .pinterest next = send next 10 different ones
// NO 1 random, NO pink placeholder, NO repeat

const axios = require("axios");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
};

// Store per-chat: last query + images + offset, so "more" no repeat
const SESSIONS = new Map(); // from -> { query, images: [], offset: 0, time: Date.now() }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 60000, maxContentLength: 30 * 1024 * 1024, headers: HEADERS });
  const ct = String(r.headers["content-type"] || "");
  if (!ct.startsWith("image/")) throw new Error("Not image");
  const buf = Buffer.from(r.data);
  if (buf.length < 15000) throw new Error("Image too small - placeholder/pink rejected");
  return buf;
}
function isPinterestLink(text) { return /pinterest\.com|pin\.it|pinterest\./i.test(text); }
function cleanPinImg(u) {
  if (!u) return null;
  if (/placeholder|pink|avatar|default|logo/i.test(u) && !/pinimg\.com/.test(u)) return null;
  return u.replace("/236x/", "/736x/").replace("/474x/", "/736x/").replace("/564x/", "/736x/").replace("/170x/", "/736x/");
}

// ===== SEARCH - combine 3 sources, dedupe, need 20+ =====
async function searchPinterest(query) {
  let all = [];
  const add = (arr) => {
    for (const x of arr || []) {
      const u = cleanPinImg(typeof x === "string" ? x : x.image || x.url || x.src || x.media || x.download);
      if (u && u.startsWith("http") && !all.includes(u)) all.push(u);
    }
  };

  // 1. Siputzx
  try {
    const r = await axios.get(`https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
    const data = r.data?.data || r.data?.result || r.data;
    const arr = Array.isArray(data) ? data : data?.pins || data?.results || [];
    add(arr);
  } catch (e) { console.log("[PIN Siputzx fail]", e.message.slice(0, 60)); }

  // 2. Vreden
  try {
    const r = await axios.get(`https://api.vreden.my.id/api/pinterest?query=${encodeURIComponent(query)}`, { timeout: 30000, headers: HEADERS });
    const data = r.data?.result || r.data?.data || r.data;
    add(Array.isArray(data) ? data : []);
  } catch (e) { console.log("[PIN Vreden fail]", e.message.slice(0, 60)); }

  // 3. Direct Pinterest search scrape - MOST ACCURATE for "girl baddies"
  try {
    const r = await axios.get(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
    const html = String(r.data || "");
    const matches = [...html.matchAll(/https:\/\/i\.pinimg\.com\/[^"\\ ]+\.(?:jpg|jpeg|png|webp)/g)].map(m => m[0]);
    add([...new Set(matches)]);
  } catch (e) { console.log("[PIN Direct fail]", e.message.slice(0, 60)); }

  // 4. If still <10, try query variation: "girl baddies pfp" / "baddie pfp"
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
    // No more - re-search for fresh ones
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
      await sleep(600); // avoid spam block
    } catch (e) {
      console.log("[PIN send fail]", url.slice(0, 60), e.message);
      session.offset++; // skip bad / pink / placeholder, no repeat
      continue;
    }
  }

  if (sent === 0) {
    await sock.sendMessage(from, { text: `❌ All images for *${session.query}* fail to load. Try again:\n.pinterest ${session.query}` }, { quoted: m });
  }
}

module.exports = {
  name: "pinterest",
  aliases: ["pin", "pinterestdl", "pindl", "pindownload", "pfp"],
  desc: "Real Pinterest - 10 pfp at once, more on reply",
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
      // ===== MODE: MORE / DONE / NEXT - next 10, no repeat =====
      if (["more", "done", "next", "more pfp", "send me more"].includes(lower)) {
        const session = SESSIONS.get(from);
        if (!session || !session.images.length) {
          return reply(`❌ No last search found.\n\nFirst do:\n.pinterest girl baddies\nThen:\n.pinterest more`);
        }
        if (Date.now() - session.time > 30 * 60 * 1000) {
          SESSIONS.delete(from);
          return reply(`⏰ Session don expire (30 min).\n\nDo again:\n.pinterest ${session.query}`);
        }
        session.time = Date.now();
        await reply(`🔎 Sending next 10 for *${session.query}*...`);
        return sendBatch(sock, from, m, session);
      }

      // ===== MODE: LINK - 1 pin =====
      if (isPinterestLink(input) || input.startsWith("http")) {
        if (!isPinterestLink(input)) return reply("❌ That link no be Pinterest.\n\nUse:\n.pinterest https://pin.it/xxxx\nOr:\n.pinterest girl baddies");
        await reply(`📌 Downloading Pinterest pin...`);
        // Use direct og:image
        try {
          const r = await axios.get(input, { timeout: 30000, headers: { ...HEADERS, "Accept": "text/html" } });
          const html = String(r.data || "");
          const og = html.match(/property="og:image"\s+content="([^"]+)"/);
          if (og && og[1]) {
            const buf = await fetchBuffer(cleanPinImg(og[1].replace(/&amp;/g, "&")));
            return sock.sendMessage(from, { image: buf, caption: `📌 *PINTEREST PIN*\n🔗 ${input}\n\n🏢 FACELESS TECH` }, { quoted: m });
          }
        } catch {}
        return reply("❌ No fit download that pin. Try search:\n.pinterest girl baddies");
      }

      // ===== MODE: SEARCH - 10 PFP =====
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
