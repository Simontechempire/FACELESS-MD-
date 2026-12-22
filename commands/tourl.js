"use strict";
// Commands/tourl.js - .tourl - Media to URL - FIXED
// Reply to image / video / audio / sticker / document -> Catbox URL
// No API key needed, 3 upload mirrors

const axios = require("axios");
const FormData = require("form-data");

function getMessageContent(message) {
  let cur = message;
  while (cur) {
    if (cur.ephemeralMessage?.message) { cur = cur.ephemeralMessage.message; continue; }
    if (cur.viewOnceMessage?.message) { cur = cur.viewOnceMessage.message; continue; }
    if (cur.viewOnceMessageV2?.message) { cur = cur.viewOnceMessageV2.message; continue; }
    if (cur.documentWithCaptionMessage?.message) { cur = cur.documentWithCaptionMessage.message; continue; }
    break;
  }
  return cur || {};
}

function getContext(m) {
  const msg = getMessageContent(m?.message);
  for (const t of Object.keys(msg)) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

function getMediaType(msg) {
  if (msg.imageMessage) return "image";
  if (msg.videoMessage) return "video";
  if (msg.audioMessage) return "audio";
  if (msg.stickerMessage) return "sticker";
  if (msg.documentMessage) return "document";
  return null;
}

function getExt(type, mime) {
  if (type === "image") return mime?.includes("png") ? "png" : "jpg";
  if (type === "video") return "mp4";
  if (type === "audio") return mime?.includes("ogg") ? "ogg" : "mp3";
  if (type === "sticker") return "webp";
  if (type === "document") {
    if (mime?.includes("pdf")) return "pdf";
    if (mime?.includes("zip")) return "zip";
    return "bin";
  }
  return "bin";
}

async function uploadCatbox(buffer, filename) {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", buffer, { filename, contentType: "application/octet-stream" });
  const res = await axios.post("https://catbox.moe/user/api.php", form, {
    headers: form.getHeaders(),
    timeout: 90000,
    maxContentLength: 200 * 1024 * 1024,
  });
  const url = String(res.data || "").trim();
  if (!/^https:\/\/files\.catbox\.moe\//i.test(url)) throw new Error("Catbox bad reply: " + url.slice(0, 100));
  return url;
}

async function uploadTmpfiles(buffer, filename) {
  const form = new FormData();
  form.append("file", buffer, { filename });
  const res = await axios.post("https://tmpfiles.org/api/v1/upload", form, {
    headers: form.getHeaders(),
    timeout: 90000,
  });
  const url = res.data?.data?.url;
  if (!url) throw new Error("tmpfiles no url");
  return url.replace("https://tmpfiles.org/", "https://tmpfiles.org/dl/");
}

async function upload0x0(buffer, filename) {
  const form = new FormData();
  form.append("file", buffer, { filename });
  const res = await axios.post("https://0x0.st", form, {
    headers: form.getHeaders(),
    timeout: 90000,
  });
  const url = String(res.data || "").trim();
  if (!url.startsWith("http")) throw new Error("0x0.st failed");
  return url;
}

async function uploadSmart(buffer, filename) {
  const errors = [];
  try { return { url: await uploadCatbox(buffer, filename), host: "Catbox" }; } catch (e) { errors.push("Catbox: " + e.message.slice(0, 60)); }
  try { return { url: await uploadTmpfiles(buffer, filename), host: "Tmpfiles" }; } catch (e) { errors.push("Tmpfiles: " + e.message.slice(0, 60)); }
  try { return { url: await upload0x0(buffer, filename), host: "0x0.st" }; } catch (e) { errors.push("0x0.st: " + e.message.slice(0, 60)); }
  throw new Error(errors.join(" | "));
}

module.exports = {
  name: "tourl",
  aliases: ["tourl", "upload", "geturl", "url", "tolink"],
  desc: "Convert media to URL - reply to image/video/audio/sticker",
  category: "Tools",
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

    const msg = getMessageContent(m?.message);
    const ctx = getContext(m);
    let type = getMediaType(msg);
    let target = m;

    // If no direct media, check quoted
    if (!type) {
      const quoted = getMessageContent(ctx.quotedMessage);
      type = getMediaType(quoted);
      if (!type) {
        return reply(
          `🔗 *TO URL*\n\n` +
          `Reply to media + .tourl\n\n` +
          `Works for:\n` +
          `• Image\n` +
          `• Video\n` +
          `• Audio / Voice note\n` +
          `• Sticker\n` +
          `• Document\n\n` +
          `Example:\n` +
          `> [reply to image] .tourl`
        );
      }
      target = {
        key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false },
        message: ctx.quotedMessage
      };
    }

    try {
      await reply("⏳ Uploading media...");

      const buf = await sock.downloadMediaMessage(target, "buffer", {}, { logger: { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
      const buffer = Buffer.from(buf);
      if (!buffer.length) return reply("❌ Media empty, try again.");

      // Size check - Catbox max 200MB, but WhatsApp media usually < 64MB
      if (buffer.length > 200 * 1024 * 1024) return reply("❌ File too big (>200MB). Send smaller file.");

      // Get mime for ext
      const mime = msg[type + "Message"]?.mimetype || getMessageContent(ctx.quotedMessage)?.[type + "Message"]?.mimetype || "";
      const ext = getExt(type, mime);
      const filename = `faceless_${Date.now()}.${ext}`;

      const { url, host } = await uploadSmart(buffer, filename);

      await sock.sendMessage(from, {
        text:
          `🔗 *MEDIA TO URL - DONE*\n\n` +
          `📁 Type: ${type}\n` +
          `📦 Size: ${(buffer.length / 1024).toFixed(1)} KB\n` +
          `🌐 Host: ${host}\n` +
          `🔗 URL: ${url}\n\n` +
          `Copy the link above 👆\n\n` +
          `🏢 FACELESS TECH`
      }, { quoted: m });

    } catch (e) {
      console.error("[TOURL ERROR]", e);
      return reply(`❌ Upload failed.\n\n${String(e.message || "").slice(0, 250)}\n\nTry smaller file or try again.`);
    }
  }
};
