"use strict";
// Commands/owner/botinfo.js - .botinfo - ONLY bot info, no sub
// FACELESS TECH - Main Owners: 2348071569915 | 2348122029123

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const BAN_FILE = path.join(DB, "banned.json");
const START_TIME = globalThis.__BOT_START__ || (globalThis.__BOT_START__ = Date.now());

function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }
function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const mi = Math.floor((s % 3600) / 60);
  const se = s % 60;
  return `${d}d ${h}h ${mi}m ${se}s`;
}

module.exports = {
  name: "botinfo",
  aliases: ["info", "about"],
  desc: "Bot info - Faceless Tech",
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

    let groups = 0;
    let members = 0;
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
      `╰━━━━━━━━━━━━━━━━━━━━╯`
    );
  }
};
