"use strict";
// Commands/owner/banlist.js - .banlist - ONLY list banned, no sub
// FACELESS TECH - Main Owners: 2348071569915 | 2348122029123

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const OWNER_FILE = path.join(DB, "owners.json");
const BAN_FILE = path.join(DB, "banned.json");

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
  name: "banlist",
  aliases: [],
  desc: "Owner list banned users",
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

    const bans = readJSON(BAN_FILE, []);

    if (!bans.length) {
      return reply("🚫 *BANNED USERS*\n\nNo banned users.\n\nTo ban: .ban @user");
    }

    return reply(
      `🚫 *BANNED USERS (${bans.length})*\n\n` +
      bans.map((n, i) => `${i + 1}. +${n}`).join("\n") +
      `\n\nTo unban: .unban @user\nTo clear all: .unbanall`
    );
  }
};
