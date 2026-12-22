"use strict";
// Commands/download/telegram.js - .telegram <link> - REAL DOWNLOAD
// Link REQUIRED. Public channel post only.
// Private / c/ link = no fit download without joining, Telegram block am.

const axios = require("axios");

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml",
};

async function fetchBuffer(url) {
  const r = await axios.get(url, { responseType: "arraybuffer", timeout: 90000, maxContentLength: 64 * 1024 * 1024, headers: HEADERS });
  const buf = Buffer.from(r.data);
  if (buf.length < 10000) throw new Error("File too small - " + buf.length + " bytes");
  return buf;
}

function parseLink(input) {
  // https://t.me/channel/123, https://telegram.me/channel/123, https://t.me/c/123456/123
  const m = input.match(/t\.me\/(?:c\/)?([A-Za-z0-9_]+)\/(\d+)|telegram\.me\/(?:c\/)?([A-Za-z0-9_]+)\/(\d+)/);
  if (m) return { channel: m[1] || m[3], postId: m[2] || m[4], isPrivate: /\/c\//.test(input) };
  // t.me/channel (no post id)
  const m2 = input.match(/t\.me\/([A-Za-z0-9_]+)/);
  if (m2) return { channel: m2[1], postId: null, isPrivate: false };
  return null;
}

async function downloadFromTelegram(channel, postId) {
  const errors = [];

  // 1. Direct embed page - og:video / og:image = real media
  try {
    const embedUrl = `https://t.me/${channel}/${postId}?embed=1`;
    const r = await axios.get(embedUrl, { timeout: 30000, headers: HEADERS });
    const html = String(r.data || "");

    // Video: tgme_widget_message_video, og:video, <video src>
    const videoMatch =
      html.match(/property="og:video"\s+content="([^"]+)"/) ||
      html.match(/<video[^>]+src="([^"]+)"/) ||
      html.match(/data-src="([^"]+\.mp4[^"]*)"/) ||
      html.match(/https:\/\/cdn[^"\\ ]+\.mp4/);

    // Image: og:image
    const imageMatch = html.match(/property="og:image"\s+content="([^"]+)"/);
    const textMatch = html.match(/<div class="tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/);

    let text = "";
    if (textMatch) text = textMatch[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').trim().slice(0, 500);

    if (videoMatch && videoMatch[1]) {
      let videoUrl = videoMatch[1].replace(/&amp;/g, "&");
      return { type: "video", url: videoUrl, text, source: "Telegram Embed" };
    }
    if (imageMatch && imageMatch[1]) {
      let imgUrl = imageMatch[1].replace(/&amp;/g, "&");
      // og:image fit be thumbnail, try get full - still real
      return { type: "image", url: imgUrl, text, source: "Telegram Embed" };
    }
    // Text only post?
    if (text) return { type: "text", url: null, text, source: "Telegram Embed" };
  } catch (e) { errors.push("Embed: " + e.message.slice(0, 60)); }

  // 2. API backup - davidcyril / vreden style
  try {
    const apiUrl = `https://api.davidcyriltech.com/download/telegram?url=${encodeURIComponent(`https://t.me/${channel}/${postId}`)}`;
    const r = await axios.get(apiUrl, { timeout: 30000, headers: HEADERS });
    const d = r.data?.result || r.data?.data || r.data;
    const mediaUrl = d?.video || d?.image || d?.url || d?.download;
    if (mediaUrl && mediaUrl.startsWith("http")) {
      const isVideo = mediaUrl.includes(".mp4") || d?.type === "video";
      return { type: isVideo ? "video" : "image", url: mediaUrl, text: d?.text || d?.caption || "", source: "Telegram API" };
    }
  } catch (e) { errors.push("API: " + e.message.slice(0, 60)); }

  throw new Error("Telegram download failed: " + errors.join(" | "));
}

module.exports = {
  name: "telegram",
  aliases: ["tg", "tgdl", "telegramdl", "tpost"],
  desc: "Download Telegram post - link required, public channel only",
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
        `✈️ *TELEGRAM POST DOWNLOAD - LINK REQUIRED*\n\n` +
        `Usage:\n` +
        `.telegram https://t.me/channelname/123\n` +
        `.telegram https://t.me/movieschannel/456\n\n` +
        `❌ No link = no download.\n` +
        `Copy Telegram post link: Open Telegram > Post > Share > Copy Link`
      );
    }

    if (!/t\.me|telegram\.me/i.test(input)) {
      return reply(
        `❌ That no be Telegram link.\n\n` +
        `Use:\n` +
        `.telegram https://t.me/channelname/123`
      );
    }

    const parsed = parseLink(input);
    if (!parsed || !parsed.postId) {
      return reply(
        `❌ Link need post ID.\n\n` +
        `Correct:\n` +
        `.telegram https://t.me/channelname/123\n\n` +
        `No be:\n` +
        `.telegram https://t.me/channelname`
      );
    }

    if (parsed.isPrivate) {
      return reply(
        `❌ Private group / channel link (t.me/c/...) no fit download.\n\n` +
        `Telegram block private posts for bot.\n` +
        `Use PUBLIC channel link:\n` +
        `.telegram https://t.me/publicchannel/123\n\n` +
        `Public channel = anyone fit see am without joining.`
      );
    }

    try {
      await reply(`⏳ Downloading Telegram post...\n🔗 ${input.slice(0, 60)}...`);

      const result = await downloadFromTelegram(parsed.channel, parsed.postId);

      if (result.type === "text") {
        return reply(
          `✈️ *TELEGRAM POST - TEXT ONLY*\n\n` +
          `📝 Text: ${result.text || "No text"}\n` +
          `📢 Channel: @${parsed.channel}\n` +
          `🔗 Link: ${input}\n\n` +
          `This post no get photo/video, na text only.\n\n` +
          `🏢 FACELESS TECH`
        );
      }

      const buf = await fetchBuffer(result.url);
      if (buf.length > 64 * 1024 * 1024) return reply("❌ Media too big (>64MB). Try smaller post.");

      const caption =
        `✈️ *TELEGRAM DOWNLOADED - REAL*\n\n` +
        `📢 Channel: @${parsed.channel}\n` +
        `📝 Caption: ${result.text ? result.text.slice(0, 300) : "No caption"}\n` +
        `🌐 Via: ${result.source}\n` +
        `🔗 Link: ${input}\n\n` +
        `🏢 FACELESS TECH`;

      if (result.type === "video") {
        await sock.sendMessage(from, { video: buf, mimetype: "video/mp4", caption }, { quoted: m });
      } else {
        await sock.sendMessage(from, { image: buf, caption }, { quoted: m });
      }

    } catch (e) {
      console.error("[TELEGRAM ERROR]", e);
      return reply(
        `❌ Telegram download failed.\n\n` +
        `${String(e.message || "").slice(0, 250)}\n\n` +
        `Check:\n` +
        `• Link na PUBLIC channel? Private no go download\n` +
        `• Link complete? Copy full link: t.me/channel/123\n` +
        `• Post get media? Text-only post go send text only\n` +
        `• Try again in 1 min`
      );
    }
  }
};
