"use strict";
// Commands/owner-broadcast.js - OWNER BROADCAST - Separate file
// .broadcast / .bgroup / .bstatus
const fs = require("fs");
function digits(v) { return String(v || "").split(":")[0].replace(/@.*$/, "").replace(/\D/g, ""); }
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }
module.exports = {
  name: "broadcast",
  aliases: ["bc", "bgroup", "bstatus"],
  desc: "Owner broadcast to groups / status",
  category: "Owner",
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply, commandName;
    if (a?.sock) ({ sock, m, args = [], from, reply, commandName } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; commandName = ctx.commandName; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    const cmd = String(commandName || "broadcast").toLowerCase();
    const text = args.join(" ").trim();
    if (!text) return reply(`Usage: .${cmd} <text>`);
    if (cmd === "bstatus") {
      await sock.sendMessage("status@broadcast", { text });
      return reply("✅ Status update sent.");
    }
    const groups = await sock.groupFetchAllParticipating();
    let sent = 0, failed = 0;
    for (const jid of Object.keys(groups)) {
      try { await sock.sendMessage(jid, { text: cmd === "broadcast" ? `📣 *FACELESS BROADCAST*\n\n${text}` : text }); sent++; } catch { failed++; }
      await delay(1000);
    }
    return reply(`📣 *BROADCAST COMPLETE*\n\nSent: ${sent}\nFailed: ${failed}`);
  }
};
