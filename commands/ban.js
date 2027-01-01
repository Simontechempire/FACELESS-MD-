"use strict";
// Commands/owner/ban.js - .ban @user / .ban 234...
// OWNER = WHOEVER PAIR THE SESSION. No fixed numbers.

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const BAN_FILE = path.join(DB, "banned.json");

function digits(v) { return String(v || "").split(":")[0].split("@")[0].replace(/\D/g, ""); }
function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }
function writeJSON(f, d) { fs.mkdirSync(DB, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }

// ===== OWNER = PAIRED ACCOUNT ONLY =====
// sock.user.id / sock.user.lid = the number wey pair the bot
// If you pair am, na you be owner, you fit ban anybody.
// If another person pair am, na im be owner.
function isPairedOwner(sock, m, sender) {
  const botIds = new Set(
    [digits(sock?.user?.id), digits(sock?.user?.lid)].filter(Boolean)
  );
  if (!botIds.size) return false;

  const senderIds = new Set(
    [digits(sender), digits(m?.sender), digits(m?.key?.participant), digits(m?.key?.participantAlt)]
    .filter(Boolean)
  );

  // fromMe = message come from paired account itself
  if (m?.key?.fromMe || m?.fromMe) return true;

  for (const id of senderIds) if (botIds.has(id)) return true;
  return false;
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
  desc: "Paired owner ban user from bot",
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

    // ===== ONLY PAIRED PERSON FIT BAN =====
    if (!isPairedOwner(sock, m, sender)) {
      return reply("🔐 Only the person wey pair this bot fit ban.");
    }

    const ctx = getContext(m);
    const target = getTarget(ctx, args);
    const num = digits(target);

    if (num.length < 7) {
      return reply("Usage:\n.ban @user\n.ban 2348071569915\n\nOr reply to user message with .ban");
    }

    // Cannot ban yourself (paired owner)
    const botIds = new Set([digits(sock?.user?.id), digits(sock?.user?.lid)].filter(Boolean));
    if (botIds.has(num)) {
      return reply("❌ You cannot ban yourself (paired owner).");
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
