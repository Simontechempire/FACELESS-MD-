"use strict";
// Commands/zviewonce.js
// FACELESS X MD - REAL VIEWONCE -> NORMAL - NEW BAILEYS
// Auto: User sends viewonce image / video / voice -> Bot instantly sends as NORMAL
// Manual: Reply .vv to viewonce (uses cache, not quotedMessage)

const { downloadMediaMessage, downloadContentFromMessage } = require("@whiskeysockets/baileys");
const pino = require("pino");
const logger = pino({ level: "silent" });

// Cache original viewonce messages by stanzaId - so .vv can download even though quoted has no mediaKey
const CACHE = new Map();
function cacheSet(id, m) {
  if (!id) return;
  CACHE.set(id, { key: m.key, message: m.message, at: Date.now() });
  if (CACHE.size > 100) { const first = CACHE.keys().next().value; CACHE.delete(first); }
  setTimeout(() => CACHE.delete(id), 10 * 60 * 1000); // keep 10 min
}
function cacheGet(id) { return CACHE.get(id); }

function getInner(message) {
  let cur = message;
  for (let i = 0; i < 10; i++) {
    if (!cur || typeof cur !== "object") break;
    const next =
      cur.viewOnceMessageV2?.message ||
      cur.viewOnceMessageV2Extension?.message ||
      cur.viewOnceMessage?.message ||
      cur.ephemeralMessage?.message ||
      cur.documentWithCaptionMessage?.message;
    if (!next) break;
    cur = next;
  }
  return cur;
}

function isViewOnce(message) {
  if (!message) return false;
  if (message.viewOnceMessage || message.viewOnceMessageV2 || message.viewOnceMessageV2Extension) return true;
  if (message.ephemeralMessage?.message?.viewOnceMessage || message.ephemeralMessage?.message?.viewOnceMessageV2) return true;
  // Also check inner media has viewOnce flag (new WhatsApp)
  const inner = getInner(message);
  if (inner?.imageMessage?.viewOnce || inner?.videoMessage?.viewOnce || inner?.audioMessage?.viewOnce) return true;
  return false;
}

function getMedia(message) {
  const inner = getInner(message);
  if (!inner) return null;
  for (const t of ["imageMessage", "videoMessage", "audioMessage", "stickerMessage", "documentMessage"]) {
    if (inner[t]) return { type: t, media: inner[t] };
  }
  return null;
}

// ===== REAL DOWNLOAD - 3 METHODS, RETRY =====
async function realDownload(sock, m) {
  let lastErr = null;

  // Method 1: downloadMediaMessage with ORIGINAL message (with wrapper)
  try {
    const buf = await downloadMediaMessage({ key: m.key, message: m.message }, "buffer", {}, { logger, reuploadRequest: sock.updateMediaMessage });
    if (Buffer.isBuffer(buf) && buf.length > 100) return buf;
  } catch (e) { lastErr = e; }

  // Method 2: downloadContentFromMessage with inner media object (new Baileys)
  try {
    const info = getMedia(m.message);
    if (info?.media) {
      const stream = await downloadContentFromMessage(info.media, info.type.replace("Message", ""));
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buf = Buffer.concat(chunks);
      if (buf.length > 100) return buf;
    }
  } catch (e) { lastErr = e; }

  // Method 3: sock.downloadMediaMessage (some Baileys forks expose it)
  try {
    if (typeof sock.downloadMediaMessage === "function") {
      const buf = await sock.downloadMediaMessage({ key: m.key, message: m.message });
      if (Buffer.isBuffer(buf) && buf.length > 100) return buf;
    }
  } catch (e) { lastErr = e; }

  throw lastErr || new Error("All download methods failed - viewonce already opened / expired on server");
}

async function sendNormal(sock, chat, quoteMsg, info, buffer) {
  const media = info.media;
  const caption = media.caption || "";
  if (info.type === "imageMessage") {
    return sock.sendMessage(chat, { image: buffer, mimetype: media.mimetype || "image/jpeg", caption }, { quoted: quoteMsg });
  }
  if (info.type === "videoMessage") {
    return sock.sendMessage(chat, { video: buffer, mimetype: media.mimetype || "video/mp4", caption, gifPlayback: !!media.gifPlayback }, { quoted: quoteMsg });
  }
  if (info.type === "audioMessage") {
    // Voice: ptt true keeps it as voice note, but NORMAL (not viewonce)
    return sock.sendMessage(chat, { audio: buffer, mimetype: media.mimetype || "audio/ogg; codecs=opus", ptt: true }, { quoted: quoteMsg });
  }
  if (info.type === "stickerMessage") {
    return sock.sendMessage(chat, { sticker: buffer }, { quoted: quoteMsg });
  }
  if (info.type === "documentMessage") {
    return sock.sendMessage(chat, { document: buffer, mimetype: media.mimetype || "application/octet-stream", fileName: media.fileName || "file", caption }, { quoted: quoteMsg });
  }
}

// ===== AUTO - MUST BE CALLED INSTANTLY IN messages.upsert =====
async function onMessage(ctx) {
  const { sock, m, from } = ctx || {};
  if (!sock || !m || !from || !m.message) return false;
  if (m.key?.fromMe) return false;

  // Cache every message so .vv can find original later
  if (m.key?.id) cacheSet(m.key.id, m);

  if (!isViewOnce(m.message)) return false;
  const info = getMedia(m.message);
  if (!info) return false;

  try {
    const buffer = await realDownload(sock, m);
    await sendNormal(sock, from, m, info, buffer);
    console.log(`[VV] ✅ Auto ${info.type} ${buffer.length} bytes -> normal`);
    return true;
  } catch (e) {
    console.log("[VV AUTO FAIL]", e.message);
    // Don't spam group with error, just log. If already opened, server deleted it - can't recover.
    return false;
  }
}

module.exports = {
  name: "zvv",
  aliases: ["zviewonce", "zvo"],
  desc: "Real ViewOnce -> Normal",
  category: "General",
  ownerOnly: true,
  onMessage,
  cacheGet,

  execute: async (a, b, c) => {
    let sock, m, from, reply, isOwner;
    if (a?.sock) ({ sock, m, from, reply, isOwner } = a);
    else { sock = a; m = b; const ctx = c || {}; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; isOwner = ctx.isOwner; }
    if (!sock || !m || !from) return;
    if (!reply) reply = (t) => sock.sendMessage(from, { text: String(t) }, { quoted: m });
    if (!isOwner && !m.key?.fromMe) return reply("❌ Owner only.");

    try {
      const content = getInner(m?.message);
      const ctxInfo = content?.extendedTextMessage?.contextInfo || content?.imageMessage?.contextInfo || content?.videoMessage?.contextInfo || content?.audioMessage?.contextInfo || content?.documentMessage?.contextInfo;
      if (!ctxInfo?.quotedMessage || !ctxInfo?.stanzaId) return reply("📩 Reply to a viewonce image / video / voice with .vv");

      // FIX: Don't download from quotedMessage (no mediaKey) - use CACHE original
      const original = cacheGet(ctxInfo.stanzaId);
      if (!original) return reply("❌ Original viewonce not in cache. It was sent before bot restarted / already expired. Ask sender to resend - bot will auto-convert it instantly.");

      const info = getMedia(original.message);
      if (!info) return reply("❌ Not a viewonce media.");
      const buffer = await realDownload(sock, original);
      await sendNormal(sock, from, m, info, buffer);
    } catch (e) {
      console.error("[VV]", e.message);
      return reply("❌ Cannot download - viewonce was already opened / expired on WhatsApp server. WhatsApp deletes it after 1 open. Send a new viewonce, bot will auto-convert it instantly before it expires.");
    }
  },
};
