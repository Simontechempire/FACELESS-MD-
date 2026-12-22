"use strict";
// Commands/ping2.js - .ping2 - REAL latency
module.exports = {
  name: "ping2",
  aliases: ["p2"],
  desc: "Real ping",
  category: "General",
  execute: async (a, b, c) => {
    let sock, m, from, reply;
    if (a && a.sock) ({ sock, m, from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const start = Date.now();
    const sent = await sock.sendMessage(from, { text: "𖥂 Pinging..." }, { quoted: m });
    const latency = Date.now() - start;

    await sock.sendMessage(from, { text: `𖥂 Pong - *${latency}ms*` }, { quoted: m });
    try { await sock.sendMessage(from, { delete: sent.key }); } catch {}
  }
};
