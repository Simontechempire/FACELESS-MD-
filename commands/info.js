"use strict";
// Commands/owner/info.js - .info / .about
// Reply to someone in group -> show THAT person full details
// No reply -> show bot info
// FACELESS TECH - 2348071569915 | 2348122029123

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const BAN_FILE = path.join(DB, "banned.json");
const START_TIME = globalThis.__BOT_START__ || (globalThis.__BOT_START__ = Date.now());

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }
function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }
function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const mi = Math.floor((s % 3600) / 60);
  const se = s % 60;
  return `${d}d ${h}h ${mi}m ${se}s`;
}
function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

module.exports = {
  name: "info",
  aliases: ["about"],
  desc: "Show person full details (reply) or bot info",
  category: "Owner",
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

    const ctx = getContext(m);
    const isGroup = from?.endsWith("@g.us");

    // ---------- TARGET: mentioned > replied > typed number ----------
    let targetJid = null;
    if (ctx.mentionedJid?.length) targetJid = ctx.mentionedJid[0];
    else if (ctx.participant) targetJid = ctx.participant;
    else if (ctx.participantAlt) targetJid = ctx.participantAlt;
    else if (args[0]) {
      const n = digits(args[0]);
      if (n.length >= 7) targetJid = `${n}@s.whatsapp.net`;
    }

    // ---------- IF TARGET: SHOW THAT PERSON FULL DETAILS ----------
    if (targetJid) {
      const num = digits(targetJid);
      let name = "Unknown";
      let isAdmin = "No";
      let isSuperAdmin = "No";
      let groupRole = "Member";
      let joined = "Unknown";
      let ppUrl = null;
      let isOnWhatsApp = "Unknown";
      let isBanned = readJSON(BAN_FILE, []).includes(num) ? "YES 🚫" : "NO ✅";
      let isOwner = ["2348071569915", "2348122029123"].includes(num) ? "YES 👑 FACELESS TECH" : "NO";

      // Group details
      if (isGroup) {
        try {
          const meta = await sock.groupMetadata(from);
          const p = meta.participants.find(x =>
            digits(x.id) === num || digits(x.lid) === num || digits(x.phoneNumber) === num
          );
          if (p) {
            name = p.notify || p.name || name;
            if (p.admin === "admin") { isAdmin = "YES ✅"; groupRole = "Admin"; }
            if (p.admin === "superadmin") { isSuperAdmin = "YES ✅"; groupRole = "Super Admin / Creator"; isAdmin = "YES ✅"; }
          }
        } catch {}
      }

      // Push name from quoted message if available
      if (name === "Unknown" && m.pushName) {
        // Only use pushName if target is sender of quoted? Keep Unknown if not sure
      }

      // Profile picture
      try { ppUrl = await sock.profilePictureUrl(targetJid, "image"); } catch {}

      // WhatsApp check
      try {
        const res = await sock.onWhatsApp(`${num}@s.whatsapp.net`);
        isOnWhatsApp = res?.some(x => x.exists) ? "YES ✅" : "NO ❌";
      } catch {}

      // About / bio
      let about = "Not set / Private";
      try {
        const st = await sock.fetchStatus(targetJid).catch(() => null);
        if (st?.status) about = st.status;
      } catch {}

      const text =
        `╭━━〔 👤 PERSON INFO 〕━━╮\n` +
        `┃\n` +
        `┃ 👤 Name: ${name}\n` +
        `┃ 📞 Number: +${num}\n` +
        `┃ 🆔 JID: ${targetJid}\n` +
        `┃ 💬 WhatsApp: wa.me/${num}\n` +
        `┃ 📝 About / Bio: ${about}\n` +
        `┃ 📱 On WhatsApp: ${isOnWhatsApp}\n` +
        `┃\n` +
        `┃ 👥 *GROUP DETAILS*\n` +
        `┃ Group: ${isGroup ? "Yes - this group" : "No - DM"}\n` +
        `┃ Role: ${groupRole}\n` +
        `┃ Is Admin: ${isAdmin}\n` +
        `┃ Is SuperAdmin: ${isSuperAdmin}\n` +
        `┃\n` +
        `┃ 🛡️ *BOT DETAILS*\n` +
        `┃ Is Owner: ${isOwner}\n` +
        `┃ Is Banned: ${isBanned}\n` +
        `┃\n` +
        `╰━━━━━━━━━━━━━━━━━━━━╯`;

      // Send with PP if available
      if (ppUrl) {
        try {
          const axios = require("axios");
          const r = await axios.get(ppUrl, { responseType: "arraybuffer", timeout: 20000 });
          return sock.sendMessage(from, { image: Buffer.from(r.data), caption: text, mentions: [targetJid] }, { quoted: m });
        } catch {}
      }
      return sock.sendMessage(from, { text, mentions: [targetJid] }, { quoted: m });
    }

    // ---------- NO TARGET: SHOW BOT INFO ----------
    let groups = 0, members = 0;
    try {
      const chats = await sock.groupFetchAllParticipating();
      const list = Object.values(chats || {});
      groups = list.length;
      members = list.reduce((t, g) => t + (g.participants?.length || 0), 0);
    } catch {}
    const bans = readJSON(BAN_FILE, []);

    return reply(
      `╭━━〔 🤖 FACELESS X MD 〕━━╮\n` +
      `┃\n` +
      `┃ 🤖 Bot Name: FACELESS X MD\n` +
      `┃ 🏢 Brand: FACELESS TECH\n` +
      `┃ 📱 Bot Number: ${sock.user?.id?.split(":")[0] || "Unknown"}\n` +
      `┃ ⏰ Uptime: ${formatUptime(Date.now() - START_TIME)}\n` +
      `┃ 🛠️ Mode: ${globalThis.botMode || "public"}\n` +
      `┃ 🔣 Prefix: ${globalThis.botPrefix || "."}\n` +
      `┃ 👥 Groups: ${groups}\n` +
      `┃ 👤 Group Members: ${members}\n` +
      `┃ 🚫 Banned: ${bans.length}\n` +
      `┃\n` +
      `┃ 👑 *OWNERS - FACELESS TECH*\n` +
      `┃ 📞 +234 807 156 9915\n` +
      `┃ 📞 +234 812 202 9123\n` +
      `┃ 💬 wa.me/2348071569915\n` +
      `┃ 💬 wa.me/2348122029123\n` +
      `┃\n` +
      `╰━━━━━━━━━━━━━━━━━━━━╯\n\n` +
      `💡 To check person: Reply to person message + .info\nOr: .info @user\nOr: .info 234...`
    );
  }
};
