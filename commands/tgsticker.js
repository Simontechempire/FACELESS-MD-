"use strict";
// .tgsticker https://t.me/addstickers/PackName
// .tgsticker more

const axios = require("axios");

const DEFAULT_PACK = "FacelessPackage";
const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Referer": "https://t.me/",
};

const SESSIONS = new Map();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

function parsePack(input) {
  if (!input) return DEFAULT_PACK;
  const m = String(input).match(/addstickers\/([A-Za-z0-9_]+)/i);
  if (m) return m[1];
  const m2 = String(input).trim().match(/^([A-Za-z0-9_]+)$/);
  if (m2) return m2[1];
  return null;
}

function clean(u) {
  return String(u || "").replace(/&amp;/g, "&").replace(/[",>\\;]+$/, "").trim();
}

function collect(html) {
  const out = new Set();
  const patterns = [
    /https:\/\/[^"'\s]+\.webp[^"'\s]*/g,
    /https:\/\/[^"'\s]+\.tgs[^"'\s]*/g,
    /https:\/\/[^"'\s]+\.webm[^"'\s]*/g,
    /https:\/\/cdn\d*\.cdn\.telegram\.org\/[^"'\s\\]+/g,
  ];
  for (const p of patterns) {
    for (const m of String(html).matchAll(p)) {
      const u = clean(m[0]);
      if (u.startsWith("http") && !/logo|avatar|favicon|icon/i.test(u)) out.add(u);
    }
  }
  return [...out];
}

async function fetchPack(pack) {
  // 1. t.me
  try {
    const r = await axios.get(`https://t.me/addstickers/${pack}`, { timeout: 30000, headers: HEADERS });
    const html = String(r.data || "");
    if (html.includes("Sticker set not found")) throw new Error("Pack not found");
    const stickers = collect(html);
    if (stickers.length) return stickers;
  } catch {}

  // 2. Proxy - bypass block
  try {
    const r = await axios.get(`https://api.allorigins.win/raw?url=${encodeURIComponent(`https://t.me/addstickers/${pack}`)}`, { timeout: 30000, headers: HEADERS });
    const stickers = collect(String(r.data || ""));
    if (stickers.length) return stickers;
  } catch {}

  // 3. Wiki mirror
  try {
    const r = await axios.get(`https://stickers.wiki/telegram/${pack}/`, { timeout: 30000, headers: HEADERS });
    const stickers = collect(String(r.data || ""));
    if (stickers.length) return stickers;
  } catch {}

  throw new Error("Pack not found or blocked. Check name.");
}

async function fetchBuffer(url) {
  const r = await axios.get(url, {
    responseType: "arraybuffer", timeout: 60000,
    headers: { ...HEADERS, "Accept": "image/webp,image/*,*/*" },
    maxRedirects: 5,
  });
  const buf = Buffer.from(r.data);
  if (buf.length < 300) throw new Error("Empty");
  if (buf.slice(0, 100).toString("utf8").includes("<html")) throw new Error("HTML not image");
  return buf;
}

async function sendBatch(sock, from, m, session) {
  const batch = session.stickers.slice(session.offset, session.offset + 10);
  if (!batch.length) return sock.sendMessage(from, { text: `❌ No more stickers for *${session.pack}*.\n\nPack done ✅` }, { quoted: m });

  let sent = 0;
  for (let i = 0; i < batch.length; i++) {
    const url = batch[i];
    const num = session.offset + i + 1;
    try {
      const buf = await fetchBuffer(url);
      if (buf[0] === 0x7B || url.includes(".tgs")) {
        await sock.sendMessage(from, { document: buf, mimetype: "application/x-tgsticker", fileName: `${session.pack}-${num}.tgs`, caption: `🎭 *${session.pack} - ${num}*` }, { quoted: m });
      } else if (url.includes(".webm")) {
        await sock.sendMessage(from, { video: buf, mimetype: "video/webm", caption: `🎭 *${session.pack} - ${num}*` }, { quoted: m });
      } else {
        await sock.sendMessage(from, { sticker: buf }, { quoted: m });
      }
      sent++;
      session.offset++;
      await sleep(500);
    } catch (e) {
      session.offset++;
      continue;
    }
  }
  if (sent > 0) await sock.sendMessage(from, { text: `🎭 *${session.pack} - ${sent} sent ✅*\n\nType: *.tgsticker more*` }, { quoted: m });
  else await sock.sendMessage(from, { text: `❌ Failed. Try again:\n.tgsticker ${session.pack}` }, { quoted: m });
}

module.exports = {
  name: "tgsticker",
  aliases: ["tgstickers", "stickerpack", "tgpack", "tgs", "facelesspack"],
  desc: "Download Telegram sticker pack",
  category: "Download",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a?.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const input = args.join(" ").trim();
    const lower = input.toLowerCase();
    const key = from + "|" + (m?.sender || m?.key?.participant || "");

    try {
      if (lower === "more" || lower === "next") {
        const s = SESSIONS.get(key) || SESSIONS.get(from);
        if (!s) return reply(`❌ No last pack.\n\nFirst do:\n.tgsticker`);
        await reply(`🔎 Sending next 10 for *${s.pack}*...`);
        return sendBatch(sock, from, m, s);
      }

      const pack = parsePack(input) || DEFAULT_PACK;
      await reply(`🔎 Fetching *${pack}*...`);
      const stickers = await fetchPack(pack);
      await reply(`🎭 *${pack}*\n📦 Total: ${stickers.length}\nSending first 10...`);

      const session = { pack, stickers, offset: 0 };
      SESSIONS.set(key, session);
      SESSIONS.set(from, session);
      return sendBatch(sock, from, m, session);

    } catch (e) {
      return reply(`❌ Failed: ${e.message}\n\nCheck pack name:\n.tgsticker https://t.me/addstickers/${DEFAULT_PACK}`);
    }
  }
};
