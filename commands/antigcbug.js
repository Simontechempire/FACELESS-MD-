"use strict";
// Commands/antigcbug.js - FACELESS X MD - REAL GC BUG FIGHTER
// GROUP ONLY. GROUP ADMIN ONLY.
// .antigcbug on / .antigcbug off
// Real fight: deletes bug + kicks attacker

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "antigcbug.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function loadDB() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function saveDB(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }

function detectBug(m) {
  const msg = m?.message;
  if (!msg) return null;
  const inner = msg.viewOnceMessageV2?.message || msg.viewOnceMessage?.message || msg.ephemeralMessage?.message || msg;
  const innerType = Object.keys(inner)[0] || "";
  const content = inner.conversation || inner.extendedTextMessage?.text || inner.imageMessage?.caption || inner.videoMessage?.caption || inner.documentMessage?.caption || inner.contactMessage?.displayName || inner.locationMessage?.comment || "";
  const rawSize = JSON.stringify(msg).length;
  if (rawSize > 60000) return `HUGE STANZA ${rawSize} BYTES`;
  if (String(content).length > 4000) return `HUGE TEXT ${String(content).length} CHARS`;
  if (innerType === "contactMessage") {
    const vcard = inner.contactMessage?.vcard || "";
    if (vcard.length > 5000 || (vcard.match(/BEGIN:VCARD/g) || []).length > 5) return "CONTACT VCARD BUG";
  }
  if (innerType === "contactsArrayMessage") {
    const arr = inner.contactsArrayMessage?.contacts || [];
    if (arr.length > 10) return `CONTACTS ARRAY BUG x${arr.length}`;
  }
  if (innerType === "locationMessage" || innerType === "liveLocationMessage") {
    const loc = inner.locationMessage || inner.liveLocationMessage || {};
    if (String(loc.comment || "").length > 1000) return "LOCATION COMMENT BUG";
  }
  const ctx = inner.extendedTextMessage?.contextInfo || inner.imageMessage?.contextInfo || inner.videoMessage?.contextInfo || {};
  if ((ctx.mentionedJid || []).length > 20) return `MASS MENTION BUG x${ctx.mentionedJid.length}`;
  const t = String(content);
  if (/(.)\1{300,}/.test(t)) return "VIRTEX REPEAT BUG";
  if ((t.match(/[\u{1F000}-\u{1FAFF}]/gu) || []).length > 150) return "EMOJI FLOOD BUG";
  if ((t.match(/\n/g) || []).length > 400) return "NEWLINE FLOOD BUG";
  if (/[\u200B\u200C\u200D\uFEFF]{80,}/.test(t)) return "INVISIBLE CHAR BUG";
  if (inner.documentMessage && String(inner.documentMessage.fileName || "").length > 200) return "DOCUMENT NAME BUG";
  const btns = inner.buttonsMessage?.buttons?.length || inner.listMessage?.sections?.length || 0;
  if (btns > 10) return `BUTTON BUG x${btns}`;
  const pollOpts = inner.pollCreationMessage?.options?.length || 0;
  if (pollOpts > 12) return `POLL BUG x${pollOpts}`;
  return null;
}

module.exports = {
  name: "antigcbug",
  aliases: ["gcantibug", "antigroupbug"],
  desc: "Anti GC Bug - group admin only",
  category: "Group",
  ownerOnly: false,

  onMessage: async ({ sock, m, from, sender }) => {
    try {
      if (!from?.endsWith("@g.us")) return;
      if (!loadDB()[from]) return;
      if (m?.key?.fromMe) return;
      const bug = detectBug(m);
      if (!bug) return;
      const attacker = sender || m.key.participant || m.key.remoteJid;
      console.log(`[ANTIGCBUG] ${bug} | ${attacker} | ${from}`);
      try { await sock.sendMessage(from, { delete: m.key }); } catch {}
      let isAdmin = false, isBotAdmin = false;
      try {
        const meta = await sock.groupMetadata(from);
        const p = meta.participants.find(x => digits(x.id) === digits(attacker) || digits(x.lid) === digits(attacker));
        isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
        const bot = meta.participants.find(x => digits(x.id) === digits(sock.user?.id));
        isBotAdmin = !!(bot?.admin === "admin" || bot?.admin === "superadmin");
      } catch {}
      if (isAdmin) {
        await sock.sendMessage(from, { text: `🛡️ ANTIGCBUG: Bug deleted from admin @${digits(attacker)} | ${bug}`, mentions: [attacker] }).catch(() => {});
        return;
      }
      if (isBotAdmin) {
        await sock.sendMessage(from, { text: `🛡️ ANTIGCBUG BLOCKED\n\nBug: ${bug}\nAttacker: @${digits(attacker)}\nAction: Deleted + Kicked`, mentions: [attacker] }).catch(() => {});
        await sock.groupParticipantsUpdate(from, [attacker], "remove").catch(() => {});
      } else {
        await sock.sendMessage(from, { text: `🛡️ ANTIGCBUG BLOCKED\n\nBug: ${bug}\nAttacker: @${digits(attacker)}\nAction: Deleted only - MAKE BOT ADMIN FOR AUTO-KICK`, mentions: [attacker] }).catch(() => {});
      }
    } catch (e) { console.log("[ANTIGCBUG]", e.message); }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};
    if (!from.endsWith("@g.us")) return reply("❌ Only in groups. Use .antibug for DM / global.");
    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(from);
      const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
      isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
    } catch {}
    const isOwnerCheck = isOwner || m?.key?.fromMe || [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(digits(sender));
    if (!isAdmin && !isOwnerCheck) return reply("❌ Only group admin can use this");
    const input = (args[0] || "").toLowerCase();
    const db = loadDB();
    const on = !!db[from];
    if (input !== "on" && input !== "off") return reply(`🛡️ *ANTIGCBUG: ${on ? "ON ✅" : "OFF ❌"}*\n\n.antigcbug on - Protect THIS group\n.antigcbug off - Turn OFF`);
    if (input === "on") db[from] = true; else delete db[from];
    saveDB(db);
    return reply(`🛡️ Antigcbug ${input === "on" ? "ENABLED ✅ for THIS group" : "DISABLED ❌"}`);
  }
};
