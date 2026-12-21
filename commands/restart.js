"use strict";
// Commands/owner/restart.js - .restart - ONLY restart, no sub
// FACELESS TECH - Main Owners: 2348071569915 | 2348122029123

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const OWNER_FILE = path.join(DB, "owners.json");

const FACELESS_TECH_OWNERS = ["2348071569915", "2348122029123"];

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }
function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }

function isOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  const ids = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)].filter(Boolean));
  const owners = new Set([
    ...FACELESS_TECH_OWNERS,
    ...readJSON(OWNER_FILE, []).map(digits),
    ...(config?.mainOwner || []).map(digits),
    ...[process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean),
  ]);
  if ([...ids].some(id => owners.has(id))) return true;
  const botIds = [digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean);
  return botIds.some(id => ids.has(id));
}

module.exports = {
  name: "restart",
  aliases: ["reboot", "reload"],
  desc: "Owner restart bot",
  category: "Owner",
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, config, reply;
    if (a?.sock) ({ sock, m, args = [], from, sender, config, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender;
      config = ctx.config;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    if (!isOwner(sock, m, sender, config)) {
      return reply("🔐 FACELESS TECH owners only.\n\n📞 2348071569915 | 2348122029123");
    }

    await reply("🔄 *RESTARTING...*\n\nFACELESS X MD is restarting.\nWait small, e go come back online.\n🏢 FACELESS TECH");

    setTimeout(() => {
      process.exit(0); // Render / PM2 go restart am automatically
    }, 1000);
    return;
  }
};
