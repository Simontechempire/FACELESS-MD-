"use strict";
// Commands/general/owner.js - .owner - ONLY owner contact, no sub
// FACELESS TECH - 2348071569915 | 2348122029123

module.exports = {
  name: "owner",
  aliases: ["owners", "creator", "support", "contact", "helpdesk"],
  desc: "Contact owner - Faceless Tech support",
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

    const text =
      `👑 *CONTACT OWNER - FACELESS TECH*\n\n` +
      `🏢 Brand: FACELESS TECH\n` +
      `🤖 Bot: FACELESS X MD\n\n` +
      `👑 *OWNER 1 - FACELESS*\n` +
      `📞 +234 807 156 9915\n` +
      `💬 wa.me/2348071569915\n\n` +
      `👑 *OWNER 2 - FACELESS*\n` +
      `📞 +234 812 202 9123\n` +
      `💬 wa.me/2348122029123\n\n` +
      `🛠️ *CONTACT FOR SUPPORT*\n` +
      `• Bot not working?\n` +
      `• Pairing issue?\n` +
      `• Want your own bot?\n` +
      `• Bug / Error?\n` +
      `• Buy premium?\n\n` +
      `📩 Message any owner above.\n` +
      `Please no spam, explain your issue clearly.\n\n` +
      `🏢 FACELESS TECH`;

    // Send text first
    await reply(text);

    // Send real contact cards - user fit save / message direct
    try {
      const vcard1 =
        `BEGIN:VCARD\n` +
        `VERSION:3.0\n` +
        `FN:FACELESS TECH - Owner 1\n` +
        `ORG:FACELESS TECH\n` +
        `TEL;type=CELL;type=VOICE;waid=2348071569915:+234 807 156 9915\n` +
        `END:VCARD`;

      const vcard2 =
        `BEGIN:VCARD\n` +
        `VERSION:3.0\n` +
        `FN:FACELESS TECH - Owner 2\n` +
        `ORG:FACELESS TECH\n` +
        `TEL;type=CELL;type=VOICE;waid=2348122029123:+234 812 202 9123\n` +
        `END:VCARD`;

      await sock.sendMessage(from, {
        contacts: {
          displayName: "FACELESS TECH - Owners",
          contacts: [
            { vcard: vcard1 },
            { vcard: vcard2 }
          ]
        }
      }, { quoted: m });
    } catch {}

    return;
  }
};
