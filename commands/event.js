"use strict";
// lib/event.js - FACELESS X MD - GROUP EVENTS - UPGRADED v2
// USE ONLY THIS FILE - NO OTHER FILE NEEDED
// How it works: Once index.js does require("./lib/event.js"), this file
// patches Baileys.default by itself. Every socket sessionManager creates
// go automatically get welcome / goodbye / promote / demote / mute / etc.
// You NO need to call attach() from sessionManager.

function norm(v) {
  if (!v) return "";
  let s = String(v).trim();
  if (s.includes(":")) s = s.split(":")[0];
  s = s.replace(/@.*$/, "");
  return s.replace(/\D/g, "");
}

function formatUser(jid) {
  return `@${norm(jid)}`;
}

function getUserJid(p) {
  if (typeof p === "string") return p;
  // Baileys 7: participant fit be {id, lid} or string
  return p?.id || p?.lid || p?.jid || "";
}

// Get profile pic, fallback to null if no pfp
async function getPfp(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, "image");
    return url || null;
  } catch { return null; }
}

async function getPfpBuffer(sock, jid) {
  try {
    const url = await getPfp(sock, jid);
    if (!url) return null;
    const axios = require("axios");
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
    return Buffer.from(r.data);
  } catch { return null; }
}

// ===== MAIN HANDLER - One socket, all events =====
async function handleParticipantUpdate(sock, update) {
  try {
    const { id: groupId, participants, action, author } = update || {};
    if (!groupId?.endsWith("@g.us")) return;

    let meta = null;
    try { meta = await sock.groupMetadata(groupId); } catch {}
    const groupName = meta?.subject || "This Group";

    for (const raw of participants || []) {
      const userJid = getUserJid(raw);
      const userNum = norm(userJid);
      if (!userNum) continue;
      // Don't welcome bot itself
      const botIds = [sock?.user?.id, sock?.user?.lid].map(norm).filter(Boolean);
      const isBot = botIds.includes(userNum) || botIds.some(id => norm(userJid) === id && userNum === id && userJid.includes("@lid") === false && false);
      // Simpler bot check: if userJid matches sock.user.id raw
      if (userJid === sock?.user?.id || userJid === sock?.user?.lid) continue;

      const tag = formatUser(userJid);
      const mentions = [userJid];

      // ===== WELCOME =====
      if (action === "add") {
        const text =
          `👋 *WELCOME TO ${groupName.toUpperCase()}*\n\n` +
          `Welcome ${tag} 🎉\n\n` +
          `📌 Read group rules\n` +
          `📌 No spam, no porn\n` +
          `📌 Respect everybody\n\n` +
          `Type .menu to see bot commands\n\n` +
          `🏢 FACELESS TECH`;
        const pfp = await getPfpBuffer(sock, userJid);
        if (pfp) await sock.sendMessage(groupId, { image: pfp, caption: text, mentions }).catch(() => sock.sendMessage(groupId, { text, mentions }).catch(() => {}));
        else await sock.sendMessage(groupId, { text, mentions }).catch(() => {});
      }

      // ===== GOODBYE =====
      if (action === "remove") {
        // If author is admin and removed someone, show who removed
        const authorTag = author ? formatUser(author) : null;
        const text =
          `👋 *GOODBYE*\n\n` +
          `${tag} don comot for ${groupName} 😢\n` +
          `${authorTag ? `Removed by: ${authorTag}\n` : ``}\n` +
          `We go miss you!\n\n` +
          `🏢 FACELESS TECH`;
        const pfp = await getPfpBuffer(sock, userJid);
        if (pfp) await sock.sendMessage(groupId, { image: pfp, caption: text, mentions: author ? [userJid, author] : mentions }).catch(() => sock.sendMessage(groupId, { text, mentions }).catch(() => {}));
        else await sock.sendMessage(groupId, { text, mentions }).catch(() => {});
      }

      // ===== PROMOTE =====
      if (action === "promote") {
        const text =
          `🎉 *NEW ADMIN!*\n\n` +
          `Congrats ${tag} 🎉\n` +
          `You don become admin for ${groupName} 👑\n\n` +
          `Use your power well!\n\n` +
          `🏢 FACELESS TECH`;
        await sock.sendMessage(groupId, { text, mentions }).catch(() => {});
      }

      // ===== DEMOTE =====
      if (action === "demote") {
        const text =
          `📉 *ADMIN REMOVED*\n\n` +
          `${tag} no be admin again for ${groupName}\n\n` +
          `🏢 FACELESS TECH`;
        await sock.sendMessage(groupId, { text, mentions }).catch(() => {});
      }
    }
  } catch (e) {
    console.log("[EVENT PARTICIPANT ERROR]", e.message);
  }
}

async function handleGroupUpdate(sock, update) {
  try {
    const groupId = update?.id;
    if (!groupId?.endsWith("@g.us")) return;

    let meta = null;
    try { meta = await sock.groupMetadata(groupId); } catch {}
    const groupName = meta?.subject || "This Group";

    // Subject / Name change
    if (update.subject) {
      await sock.sendMessage(groupId, {
        text: `✏️ *GROUP NAME CHANGED*\n\nNew name: *${update.subject}*\nGroup: ${groupName}\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
    // Description change
    if (update.desc !== undefined) {
      await sock.sendMessage(groupId, {
        text: `📝 *GROUP DESCRIPTION CHANGED*\n\nNew description:\n${update.desc || "Cleared"}\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
    // Mute / Unmute (announcement)
    if (update.announce !== undefined) {
      const isMuted = update.announce === true || update.announce === "true";
      await sock.sendMessage(groupId, {
        text: isMuted
          ? `🔇 *GROUP MUTED*\n\nOnly admins fit talk now.\n\n🏢 FACELESS TECH`
          : `🔊 *GROUP OPENED*\n\nEverybody fit talk now ✅\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
    // Group picture change - skip, too noisy
  } catch (e) {
    console.log("[EVENT GROUP UPDATE ERROR]", e.message);
  }
}

function attachToSocket(sock) {
  if (!sock || sock.__facelessEventAttached) return sock;
  sock.__facelessEventAttached = true;

  sock.ev.on("group-participants.update", (update) => handleParticipantUpdate(sock, update));
  sock.ev.on("groups.update", (updates) => {
    for (const u of updates || []) handleGroupUpdate(sock, u);
  });

  return sock;
}

// ===== AUTO-PATCH BAILEYS - THIS IS WHY NO OTHER FILE NEEDED =====
// As soon as index.js does require("./lib/event.js"), this runs.
// sessionManager uses Baileys.default internally, we wrap am so every
// socket e creates go get events automatically.
let patched = false;
function autoPatch() {
  if (patched) return;
  patched = true;
  try {
    const Baileys = require("@whiskeysockets/baileys");
    const orig = Baileys.default;
    if (!orig) { console.log("[EVENT] Baileys.default not found, attach() still available"); return; }

    function wrapped(...args) {
      const sock = orig(...args);
      return attachToSocket(sock);
    }

    try {
      Object.defineProperty(Baileys, "default", { value: wrapped, writable: true, configurable: true });
      console.log("[EVENT] Auto-patched Baileys ✅ - Welcome/Goodbye/Promote/Demote/Mute auto ON");
    } catch {
      Baileys.makeWASocket = wrapped;
      console.log("[EVENT] Auto-patched via makeWASocket ✅");
    }

    // Also patch makeWASocket if e different
    try {
      if (Baileys.makeWASocket && Baileys.makeWASocket !== wrapped) {
        const orig2 = Baileys.makeWASocket;
        Baileys.makeWASocket = function (...a) { return attachToSocket(orig2(...a)); };
      }
    } catch {}
  } catch (e) {
    console.log("[EVENT] Auto-patch failed:", e.message, "- use attach(sock) manually");
  }
}

autoPatch();

module.exports = {
  name: "event",
  desc: "Group events - auto-patched, no other file needed",
  attach: attachToSocket,
  handleParticipantUpdate,
  handleGroupUpdate,
};
