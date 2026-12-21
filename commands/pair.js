"use strict";
// Commands/general/pair.js - .pair - ONLY pair link, no sub
// FACELESS TECH - 2348071569915 | 2348122029123

const PAIR_URL = "https://faceless-multiple-md.onrender.com";

module.exports = {
  name: "pair",
  aliases: ["pairing", "getpair", "link", "connect", "session"],
  desc: "Get pair link - Faceless Multiple MD",
  category: "General",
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

    // If user send number: .pair 2348071569915 -> give direct link with number
    const num = (args[0] || "").replace(/\D/g, "");
    const link = num ? `${PAIR_URL}/pair?number=${num}` : PAIR_URL;

    return reply(
      `🔗 *PAIR YOUR BOT - FACELESS MULTIPLE MD*\n\n` +
      `1️⃣ Open this link:\n` +
      `${link}\n\n` +
      `2️⃣ Enter your bot number (e.g. 2348071569915)\n` +
      `3️⃣ Copy the 8-digit Pair Code\n` +
      `4️⃣ For WhatsApp:\n` +
      `Settings → Linked Devices → Link a Device\n` +
      `→ Link with phone number instead\n` +
      `→ Paste code\n\n` +
      `✅ Bot go connect after you enter code.\n\n` +
      `⚠️ Note:\n` +
      `• Code dey expire fast, enter am quick\n` +
      `• Render fit take 30-60 secs to load first time\n` +
      `• Use bot number, no be your main number\n\n` +
      `🏢 FACELESS TECH\n` +
      `📞 2348071569915 | 2348122029123`
    );
  }
};
