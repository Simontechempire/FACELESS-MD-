"use strict";
// Commands/group/addtheme.js - .addtheme - ONLY add group theme, no sub
// Reply to image only - Group Admin only
// FACELESS TECH - 2348071569915 | 2348122029123

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

function getQuoted(m) {
  const ctx = getContext(m);
  return ctx.quotedMessage || null;
}

module.exports = {
  name: "addtheme",
  aliases: ["settheme", "grouptheme", "theme"],
  desc: "Set group theme - reply to image, admin only",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a?.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // 1. Must be group
    if (!from?.endsWith("@g.us")) {
      return reply("❌ This command na for group only.\n\nGo group, reply to image + .addtheme");
    }

    // 2. Check if sender is group admin - UPDATED: Everyone no fit change theme again, only admin
    let isAdmin = false;
    let isOwner = false;
    let groupName = "This Group";
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;
      const me = digits(sender || m?.sender || m?.key?.participant);
      const botId = digits(sock.user?.id);
      const p = meta.participants.find(x =>
        digits(x.id) === me || digits(x.lid) === me || digits(x.phoneNumber) === me
      );
      if (p?.admin === "admin" || p?.admin === "superadmin") isAdmin = true;
      // Bot owner fit also use am
      if (["2348071569915", "2348122029123"].includes(me)) isOwner = true;
      // Bot itself must be admin to change theme
      const botP = meta.participants.find(x => digits(x.id) === botId || digits(x.lid) === botId);
      if (!botP || (botP.admin !== "admin" && botP.admin !== "superadmin")) {
        return reply("❌ Bot must be Admin first to change group theme.\n\nMake bot admin, then try again.");
      }
    } catch (e) {
      return reply("❌ No fit load group info. Try again.");
    }

    if (!isAdmin && !isOwner) {
      return reply(
        `🔒 *GROUP ADMIN ONLY*\n\n` +
        `Only group admin fit change group theme.\n` +
        `Everyone no fit change am again.\n\n` +
        `Ask admin make e reply to image + .addtheme`
      );
    }

    // 3. Must reply to image only
    const quoted = getQuoted(m);
    const quotedImage = quoted?.imageMessage;
    const quotedDocImage = quoted?.documentMessage?.mimetype?.startsWith("image/") ? quoted.documentMessage : null;

    if (!quotedImage && !quotedDocImage) {
      return reply(
        `🖼️ *REPLY TO IMAGE ONLY*\n\n` +
        `How to use:\n` +
        `1. Reply to any image\n` +
        `2. Type .addtheme\n\n` +
        `Example:\n` +
        `> [reply to image] .addtheme\n\n` +
        `❌ No fit use text, video, sticker — image only.`
      );
    }

    // 4. Download image + set as group theme (group picture)
    try {
      await reply("⏳ Changing group theme...");

      const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
      let stream;
      let buffer = Buffer.alloc(0);

      if (quotedImage) {
        stream = await downloadContentFromMessage(quotedImage, "image");
      } else {
        stream = await downloadContentFromMessage(quotedDocImage, "image");
      }

      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk]);
      }

      if (!buffer.length) return reply("❌ No fit download image. Try another image.");

      // Set group picture = group theme
      await sock.updateProfilePicture(from, buffer);

      return reply(
        `✅ *GROUP THEME UPDATED*\n\n` +
        `Group: ${groupName}\n` +
        `Changed by: Admin\n` +
        `New theme don set ✅\n\n` +
        `🏢 FACELESS TECH`
      );
    } catch (e) {
      console.error("[ADDTHEME ERROR]", e);
      return reply("❌ Failed to change theme.\n\nMake sure:\n• Bot na Admin\n• You reply to image\n• Image no too big");
    }
  }
};
