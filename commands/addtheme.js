"use strict";
// Commands/group/addtheme.js - .addtheme - FIXED LID/JID ADMIN CHECK
// Bot was admin but code dey check LID vs JID, so e fail. Now check all IDs.

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }

// Normalize any ID: "234...@s.whatsapp.net", "123...:12@lid", "234..." -> digits only
function norm(v) {
  if (!v) return "";
  let s = String(v).trim();
  // "123456:12@lid" -> take before :
  if (s.includes(":")) s = s.split(":")[0];
  // remove @... part
  s = s.replace(/@.*$/, "");
  return s.replace(/\D/g, "");
}

// Get ALL bot identities: JID + LID + phone
function getBotIds(sock) {
  const ids = new Set();
  const u = sock?.user || {};
  // sock.user.id is usually LID in Baileys 7
  // sock.user.lid may exist, also sock.user.jid
  for (const raw of [u.id, u.lid, u.jid, u.phoneNumber, sock?.authState?.creds?.me?.id, sock?.authState?.creds?.me?.lid]) {
    const n = norm(raw);
    if (n) ids.add(n);
    if (raw) ids.add(String(raw).split(":")[0].split("@")[0]);
  }
  return [...ids].filter(Boolean);
}

// Get ALL sender identities
function getSenderIds(sender, m) {
  const ids = new Set();
  for (const raw of [sender, m?.sender, m?.key?.participant, m?.key?.participantAlt, m?.key?.remoteJidAlt]) {
    const n = norm(raw);
    if (n) ids.add(n);
  }
  return [...ids].filter(Boolean);
}

// Does this participant match ANY of these ids? Check id, lid, phoneNumber, jid
function matchParticipant(p, ids) {
  if (!p || !ids.length) return false;
  const pIds = [p.id, p.lid, p.phoneNumber, p.jid].map(norm).filter(Boolean);
  // Also raw participant id without split
  for (const pid of pIds) {
    if (ids.includes(pid)) return true;
  }
  return false;
}

function isAdminParticipant(p) {
  if (!p) return false;
  // Baileys 7: admin = "admin" | "superadmin" | null, also isAdmin / isSuperAdmin boolean in some versions
  return p.admin === "admin" || p.admin === "superadmin" || p.isAdmin === true || p.isSuperAdmin === true;
}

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
  desc: "Set group theme - reply to image, admin only - FIXED LID/JID",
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

    if (!from?.endsWith("@g.us")) {
      return reply("❌ This command na for group only.\n\nGo group, reply to image + .addtheme");
    }

    let isAdmin = false;
    let isOwner = false;
    let groupName = "This Group";
    let botIsAdmin = false;
    try {
      const meta = await sock.groupMetadata(from);
      groupName = meta.subject || groupName;

      // ===== FIXED: BOT CHECK - check JID + LID + phone =====
      const botIds = getBotIds(sock);
      const senderIds = getSenderIds(sender, m);
      console.log("[ADDTHEME] Bot IDs:", botIds, "| Sender IDs:", senderIds, "| Participants:", meta.participants.length);

      const senderP = meta.participants.find(x => matchParticipant(x, senderIds));
      if (isAdminParticipant(senderP)) isAdmin = true;

      // Owner check - check digits of sender
      if (senderIds.some(id => ["2348071569915", "2348122029123"].includes(id))) isOwner = true;
      // Also check raw sender string contains owner number
      if (["2348071569915", "2348122029123"].some(n => String(sender || "").includes(n))) isOwner = true;

      const botP = meta.participants.find(x => matchParticipant(x, botIds));
      console.log("[ADDTHEME] Bot participant found:", !!botP, "admin:", botP?.admin, "id:", botP?.id, "lid:", botP?.lid);
      if (botP && isAdminParticipant(botP)) botIsAdmin = true;

      // FALLBACK: If bot not found by ID, try by sock.user.id raw match (Baileys sometimes stores LID only)
      if (!botP) {
        console.log("[ADDTHEME] Bot not found in participants - IDs tried:", botIds);
      }

      if (!botIsAdmin) {
        return reply("❌ Bot must be Admin first to change group theme.\n\nMake bot admin, then try again.\n\nIf bot don be admin already, remove bot and add am again - WhatsApp LID go refresh.");
      }
    } catch (e) {
      console.error("[ADDTHEME META]", e);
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
