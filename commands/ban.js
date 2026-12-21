"use strict";
// Commands/owner/ban.js - .ban @user / .ban 234... - ONLY ban, no sub
// FACELESS TECH - Main Owners: 2348071569915 | 2348122029123

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const OWNER_FILE = path.join(DB, "owners.json");
const BAN_FILE = path.join(DB, "banned.json");

const FACELESS_TECH_OWNERS = ["2348071569915", "2348122029123"];

function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }
function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }
function writeJSON(f, d) { fs.mkdirSync(DB, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }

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

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

function getTarget(ctx, args) {
  if (ctx.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx.participantAlt) return ctx.participantAlt;
  if (ctx.participant) return ctx.participant;
  if (args[0]) {
    const n = digits(args[0]);
    if (n.length >= 7 && n.length <= 15) return `${n}@s.whatsapp.net`;
  }
  return null;
}

module.exports = {
  name: "ban",
  aliases: [],
  desc: "Owner ban user from bot",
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

    const ctx = getContext(m);
    const target = getTarget(ctx, args);
    const num = digits(target);

    if (num.length < 7) {
      return reply("Usage:\n.ban @user\n.ban 2348071569915\n\nOr reply to user message with .ban");
    }

    // Cannot ban main owner
    if (FACELESS_TECH_OWNERS.includes(num)) {
      return reply("❌ Cannot ban FACELESS TECH main owner.");
    }

    const bans = readJSON(BAN_FILE, []);
    if (bans.includes(num)) {
      return reply(`⚠️ ${num} is already banned.`);
    }

    bans.push(num);
    writeJSON(BAN_FILE, [...new Set(bans)]);

    return reply(`✅ *BANNED*\n\nNumber: +${num}\nThis user no fit use bot again.\n\nTo unban: .unban @user`);
  }
};
