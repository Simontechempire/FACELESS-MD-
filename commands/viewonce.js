"use strict";
// Commands/viewonce.js - FACELESS X MD - VIEW ONCE REVEAL - FIXED
// .vv - reply to a view-once message to reveal it
// Works because onMessage caches the view-once media ON ARRIVAL

const cache = new Map(); // stanzaId -> { buffer, mtype, caption, time }

function unwrap(msg) {
  if (!msg) return null;
  if (msg.viewOnceMessageV2?.message) return msg.viewOnceMessageV2.message;
  if (msg.viewOnceMessage?.message) return msg.viewOnceMessage.message;
  if (msg.ephemeralMessage?.message) return unwrap(msg.ephemeralMessage.message);
  return msg;
}

module.exports = {
  name: "viewonce",
  aliases: ["vv", "readvo", "read", "readviewonce"],
  desc: "Reveal view-once message - reply to it",
  category: "General",
  ownerOnly: false,

  // 1. CACHE ON ARRIVAL - this is what makes it work
  onMessage: async ({ sock, m }) => {
    try {
      const msg = m?.message;
      if (!msg) return;
      const inner = unwrap(msg);
      if (!inner) return;
      const type = Object.keys(inner)[0] || "";
      const content = inner[type] || {};
      const isVO = !!(content.viewOnce || msg.viewOnceMessageV2 || msg.viewOnceMessage);
      if (!isVO) return;
      if (!["imageMessage", "videoMessage", "audioMessage"].includes(type)) return;

      const id = m.key.id;
      // Don't download twice
      if (cache.has(id)) return;
      try {
        const buf = await sock.downloadMediaMessage({ key: m.key, message: msg });
        if (buf) {
          cache.set(id, { buffer: buf, mtype: type, caption: content.caption || "", time: Date.now() });
          // Keep cache 10 mins, then delete to save RAM
          setTimeout(() => cache.delete(id), 10 * 60 * 1000);
          console.log(`[VV] Cached view-once ${type} ${id}`);
        }
      } catch (e) { console.log("[VV] Cache failed", e.message); }
    } catch {}
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) ({ sock, m, args = [], from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const ctx = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || m?.message?.videoMessage?.contextInfo;
    if (!ctx?.quotedMessage || !ctx?.stanzaId) {
      return reply("🗑️ Reply to a *view-once* message to reveal it.\n\nUsage: Reply to view-once + .vv");
    }

    const quoted = ctx.quotedMessage;
    const hasVO = !!(quoted.viewOnceMessageV2 || quoted.viewOnceMessage || quoted.imageMessage?.viewOnce || quoted.videoMessage?.viewOnce || quoted.audioMessage?.viewOnce);
    if (!hasVO) return reply("❌ This is not a view-once message!");

    // 2. Get from cache - reply does not have the key, so cache is the only way
    const got = cache.get(ctx.stanzaId);
    if (!got) {
      return reply("❌ View-once not cached.\n\nBot must be online when the view-once was SENT.\nIf bot was offline / restarted, it cannot reveal it.\nSend a new view-once while bot is online, then reply + .vv");
    }

    try {
      if (got.mtype === "videoMessage") {
        await sock.sendMessage(from, { video: got.buffer, caption: got.caption || "👁️ View-once revealed", mimetype: "video/mp4" }, { quoted: m });
      } else if (got.mtype === "audioMessage") {
        await sock.sendMessage(from, { audio: got.buffer, ptt: true, mimetype: "audio/ogg; codecs=opus" }, { quoted: m });
      } else {
        await sock.sendMessage(from, { image: got.buffer, caption: got.caption || "👁️ View-once revealed", mimetype: "image/jpeg" }, { quoted: m });
      }
    } catch (e) { return reply(`❌ Reveal failed.\n${e.message}`); }
  }
};
