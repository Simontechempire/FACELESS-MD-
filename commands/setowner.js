"use strict";
// Commands/owner/setowner.js - .setowner - REAL, SAVED TO FILE
// .setowner 2348071569915 = set owner
// .setowner @user / reply = set that user
// .setowner list = show owners
// .setowner remove 234... = remove owner
// Saved to Owners.json, bot go remember after restart / redeploy (if file dey GitHub)

const fs = require("fs");
const path = require("path");

// Owners file - for same folder as this file, go up to project root
const OWNERS_FILE = path.join(__dirname, "..", "..", "Owners.json");
// Fallback: if your project use config.js, also try there
const CONFIG_FILE = path.join(__dirname, "..", "..", "config.js");

function loadOwners() {
  try {
    if (fs.existsSync(OWNERS_FILE)) {
      const data = JSON.parse(fs.readFileSync(OWNERS_FILE, "utf8"));
      if (Array.isArray(data)) return [...new Set(data.map(String))];
      if (Array.isArray(data.owners)) return [...new Set(data.owners.map(String))];
    }
  } catch {}
  // Default owners from your old code - keep dem, no lose access
  return ["2348071569915", "2348122029123"];
}

function saveOwners(owners) {
  fs.writeFileSync(OWNERS_FILE, JSON.stringify([...new Set(owners.map(String))], null, 2));
}

function digits(v) {
  return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, "");
}

function getQuotedSender(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    const ctx = msg[t]?.contextInfo;
    if (ctx?.participant) return ctx.participant;
  }
  return null;
}

function getMentioned(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage"]) {
    const ctx = msg[t]?.contextInfo;
    if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  }
  return null;
}

module.exports = {
  name: "setowner",
  aliases: ["addowner", "setowners", "owneradd"],
  desc: "Set bot owner - saved, real",
  category: "Owner",
  ownerOnly: false, // we check manually inside, so first owner fit set
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a?.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender || m?.sender || m?.key?.participant || m?.key?.remoteJid;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const senderNum = digits(sender);
    let owners = loadOwners();

    // ===== LIST =====
    if (args[0]?.toLowerCase() === "list") {
      if (!owners.includes(senderNum)) return reply("❌ Only owner fit see owner list.");
      return reply(
        `👑 *BOT OWNERS*\n\n` +
        owners.map((n, i) => `${i + 1}. +${n} - wa.me/${n}`).join("\n") +
        `\n\nTo add:\n.setowner 234...\nTo remove:\n.setowner remove 234...`
      );
    }

    // ===== REMOVE =====
    if (args[0]?.toLowerCase() === "remove") {
      if (!owners.includes(senderNum)) return reply("❌ Only owner fit remove owner.");
      const target = digits(args[1] || getMentioned(m) || getQuotedSender(m) || "");
      if (!target) return reply(`❌ Who you wan remove?\n\n.setowner remove 2348071569915`);
      if (!owners.includes(target)) return reply(`❌ +${target} no be owner.`);
      if (owners.length <= 1) return reply(`❌ No fit remove last owner. Add another owner first.`);
      owners = owners.filter(n => n !== target);
      saveOwners(owners);
      // Also try update global if your bot uses global.owner
      try { global.owner = owners; } catch {}
      return reply(`✅ *OWNER REMOVED*\n\nRemoved: +${target}\nRemaining owners: ${owners.length}\n\n🏢 FACELESS TECH`);
    }

    // ===== SET / ADD =====
    // Target: number arg > mention > quoted reply > none
    let target = digits(args[0] || "");
    if (!target) target = digits(getMentioned(m) || "");
    if (!target) target = digits(getQuotedSender(m) || "");

    if (!target) {
      return reply(
        `👑 *SETOWNER*\n\n` +
        `Usage:\n` +
        `.setowner 2348071569915\n` +
        `.setowner @user\n` +
        `> [reply to user] .setowner\n\n` +
        `List:\n` +
        `.setowner list\n\n` +
        `Remove:\n` +
        `.setowner remove 234...`
      );
    }

    if (target.length < 10 || target.length > 15) {
      return reply(`❌ Invalid number: ${target}\n\nUse full number with country code, no +:\n.setowner 2348071569915`);
    }

    // Only existing owner fit add new owner - except if no owners file yet (first setup)
    const isOwner = owners.includes(senderNum);
    const isFirstSetup = !fs.existsSync(OWNERS_FILE);
    if (!isOwner && !isFirstSetup) {
      return reply(
        `🔒 *OWNER ONLY*\n\n` +
        `Only bot owner fit set new owner.\n` +
        `You: +${senderNum}\n` +
        `Owners: ${owners.map(n => "+" + n).join(", ")}`
      );
    }

    if (owners.includes(target)) {
      return reply(`✅ +${target} don already be owner.\n\nOwners:\n${owners.map(n => "+" + n).join("\n")}`);
    }

    owners.push(target);
    saveOwners(owners);
    try { global.owner = owners; } catch {}

    return reply(
      `✅ *OWNER SET - SAVED*\n\n` +
      `New Owner: +${target}\n` +
      `Link: wa.me/${target}\n` +
      `Set by: +${senderNum}\n` +
      `Total Owners: ${owners.length}\n\n` +
      `Owners now:\n${owners.map(n => "+" + n).join("\n")}\n\n` +
      `⚠️ For Render: Owners.json go reset if you redeploy from GitHub without committing it.\n` +
      `To make am permanent: GitHub > Add Owners.json with this list > Commit.\n\n` +
      `🏢 FACELESS TECH`
    );
  }
};
