"use strict";
// Commands/antidelete.js - ONLY THIS FILE NEEDED
// Loader already calls onMessage for all commands, so no sessionManager edit.
// .antidelete on / off - per group / per DM. Only restores when ON in THAT chat.

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "antidelete.json");
const CACHE = new Map();

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chatId) { return load()[chatId] === true; }

module.exports = {
  name: "antidelete",
  aliases: ["antidel", "ad"],
  desc: "Restore deleted messages when ON",
  category: "Owner",
  ownerOnly: true,

  onMessage: async ({ sock, m, from, sender }) => {
    try {
      if (!sock || !m) return;
      const chatId = from || m?.key?.remoteJid;
      if (!chatId) return;

      // DELETED - REVOKE
      const proto = m?.message?.protocolMessage;
      if (proto?.type === 0 || proto?.type === "REVOKE") {
        if (!isOn(chatId)) return; // OFF in this group/DM = do nothing
        const cached = CACHE.get(proto?.key?.id);
        if (!cached) return;
        const who = "@" + digits(cached.sender);
        const head = `🗑️ *DELETED RESTORED*\n👤 ${who}\n\n`;
        if (cached.type === "text") await sock.sendMessage(chatId, { text: head + `📝 ${cached.text}`, mentions: [cached.sender] });
        if (cached.type === "image") await sock.sendMessage(chatId, { image: cached.buffer, caption: head + `🖼️ Deleted Image\n${cached.caption || ""}`, mentions: [cached.sender] });
        if (cached.type === "video") await sock.sendMessage(chatId, { video: cached.buffer, caption: head + `🎥 Deleted Video\n${cached.caption || ""}`, mentions: [cached.sender] });
        if (cached.type === "sticker") {
          await sock.sendMessage(chatId, { text: head + `🏷️ Deleted Sticker`, mentions: [cached.sender] });
          await sock.sendMessage(chatId, { sticker: cached.buffer });
        }
        if (cached.type === "audio") {
          await sock.sendMessage(chatId, { audio: cached.buffer, mimetype: "audio/ogg; codecs=opus", ptt: true });
          await sock.sendMessage(chatId, { text: head + `🎤 Deleted Voice Note`, mentions: [cached.sender] });
        }
        CACHE.delete(proto?.key?.id);
        return;
      }

      // CACHE - only if ON in this chat
      if (!isOn(chatId)) return;
      const msg = m.message || {};
      const id = m?.key?.id;
      if (!id || m?.key?.fromMe) return;

      if (msg.conversation || msg.extendedTextMessage?.text) {
        CACHE.set(id, { sender, type: "text", text: msg.conversation || msg.extendedTextMessage?.text });
      } else if (msg.imageMessage) {
        try { CACHE.set(id, { sender, type: "image", buffer: await sock.downloadMediaMessage(m), caption: msg.imageMessage.caption || "" }); } catch {}
      } else if (msg.videoMessage) {
        try { CACHE.set(id, { sender, type: "video", buffer: await sock.downloadMediaMessage(m), caption: msg.videoMessage.caption || "" }); } catch {}
      } else if (msg.stickerMessage) {
        try { CACHE.set(id, { sender, type: "sticker", buffer: await sock.downloadMediaMessage(m) }); } catch {}
      } else if (msg.audioMessage) {
        try { CACHE.set(id, { sender, type: "audio", buffer: await sock.downloadMediaMessage(m) }); } catch {}
      }
      if (CACHE.size > 500) CACHE.delete(CACHE.keys().next().value);
    } catch {}
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const isOwnerCheck = m?.key?.fromMe || isOwner || [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(digits(sender));
    if (!isOwnerCheck) return reply("🔐 Owner only.");

    const action = (args[0] || "").toLowerCase();
    const isGroup = from.endsWith("@g.us");
    const d = load();
    if (action === "on") { d[from] = true; save(d); return reply(`✅ ANTIDELETE ON\nFor: ${isGroup ? "This Group" : "This DM"}\nRestores: Text, Image, Video, Sticker, Voice Note`); }
    if (action === "off") { delete d[from]; save(d); return reply(`❌ ANTIDELETE OFF\nFor: ${isGroup ? "This Group" : "This DM"}`); }
    return reply(`🗑️ ANTIDELETE\nStatus here: ${isOn(from) ? "🟢 ON" : "🔴 OFF"}\n\n.antidelete on\n.antidelete off`);
  }
};
