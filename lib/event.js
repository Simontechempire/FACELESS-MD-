"use strict";
// lib/event.js - FACELESS X MD - GROUP EVENTS - UPGRADED v2
// USE ONLY THIS FILE - NO OTHER FILE NEEDED
// Once index.js does require("./lib/event.js"), this file patches
// Baileys by itself. Every socket go get welcome / goodbye / etc.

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
  return p?.id || p?.lid || p?.jid || "";
}

async function getPfpBuffer(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, "image");
    if (!url) return null;
    const axios = require("axios");
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 15000 });
    return Buffer.from(r.data);
  } catch { return null; }
}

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
      if (userJid === sock?.user?.id || userJid === sock?.user?.lid) continue;

      const tag = formatUser(userJid);
      const mentions = [userJid];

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

      if (action === "remove") {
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

      if (action === "promote") {
        const text =
          `🎉 *NEW ADMIN!*\n\n` +
          `Congrats ${tag} 🎉\n` +
          `You don become admin for ${groupName} 👑\n\n` +
          `Use your power well!\n\n` +
          `🏢 FACELESS TECH`;
        await sock.sendMessage(groupId, { text, mentions }).catch(() => {});
      }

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

    if (update.subject) {
      await sock.sendMessage(groupId, {
        text: `✏️ *GROUP NAME CHANGED*\n\nNew name: *${update.subject}*\nGroup: ${groupName}\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
    if (update.desc !== undefined) {
      await sock.sendMessage(groupId, {
        text: `📝 *GROUP DESCRIPTION CHANGED*\n\nNew description:\n${update.desc || "Cleared"}\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
    if (update.announce !== undefined) {
      const isMuted = update.announce === true || update.announce === "true";
      await sock.sendMessage(groupId, {
        text: isMuted
          ? `🔇 *GROUP MUTED*\n\nOnly admins fit talk now.\n\n🏢 FACELESS TECH`
          : `🔊 *GROUP OPENED*\n\nEverybody fit talk now ✅\n\n🏢 FACELESS TECH`
      }).catch(() => {});
    }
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

let patched = false;
function autoPatch() {
  if (patched) return;
  patched = true;
  try {
    const Baileys = require("@whiskeysockets/baileys");
    const orig = Baileys.default;
    if (!orig) { console.log("[EVENT] Baileys.default not found"); return; }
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
    try {
      if (Baileys.makeWASocket && Baileys.makeWASocket !== wrapped) {
        const orig2 = Baileys.makeWASocket;
        Baileys.makeWASocket = function (...a) { return attachToSocket(orig2(...a)); };
      }
    } catch {}
  } catch (e) {
    console.log("[EVENT] Auto-patch failed:", e.message);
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
