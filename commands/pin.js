"use strict";
// Commands/pin.js - FACELESS X MD - PIN
// .pin - pin this chat / group to top
// .pin + reply to message - pin that message in group
// .unpin - unpin

module.exports = {
  name: "pin",
  aliases: ["unpin", "pinmsg"],
  desc: "Pin chat / message",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
    const raw = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
    const cmd = raw.trim().split(/\s+/)[0].replace(/^[.!\/]/, "").toLowerCase();

    // --- UNPIN ---
    if (cmd === "unpin") {
      try {
        await sock.chatModify({ pin: false }, from);
        return reply("📌 Chat unpinned ✅");
      } catch (e) { return reply(`❌ Unpin failed.\n${e.message}`); }
    }

    // --- PIN MESSAGE (reply) ---
    const quoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedKey = m?.message?.extendedTextMessage?.contextInfo?.stanzaId;
    const quotedJid = m?.message?.extendedTextMessage?.contextInfo?.participant;

    if (quoted && quotedKey) {
      if (!from.endsWith("@g.us")) return reply("❌ Message pin only works in groups");
      try {
        // Baileys message pin - pin for 24h (86400 sec)
        const days = parseInt(args[0]) || 1;
        const seconds = days === 7 ? 604800 : days === 30 ? 2592000 : 86400;
        await sock.sendMessage(from, {
          pin: {
            type: 1,
            time: seconds,
            key: { remoteJid: from, fromMe: false, id: quotedKey, participant: quotedJid }
          }
        });
        return reply(`📌 Message pinned ✅ for ${days} day(s)`);
      } catch (e) {
        // Fallback - pin chat if message pin not supported on this Baileys version
        console.log("[PIN] msg pin failed, fallback chat pin", e.message);
        try { await sock.chatModify({ pin: true }, from); return reply("📌 Chat pinned ✅\n(Message pin not supported on this Baileys version, chat pinned instead)"); }
        catch (e2) { return reply(`❌ Pin failed.\n${e2.message}`); }
      }
    }

    // --- PIN CHAT ---
    try {
      await sock.chatModify({ pin: true }, from);
      return reply("📌 Chat pinned ✅\n\nTip: Reply to a message + .pin to pin that message");
    } catch (e) { return reply(`❌ Pin failed.\n${e.message}`); }
  }
};
