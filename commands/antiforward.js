"use strict";
// Commands/antiforward.js - FACELESS X MD - ANTI FORWARD
// .antiforward on / off - Group only, Admin only
// Deletes any forwarded message + warns sender

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "antiforward.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function loadDB() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function saveDB(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage", "contactMessage", "locationMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

module.exports = {
  name: "antiforward",
  aliases: ["antiforwarded", "noforward"],
  desc: "Block forwarded messages in group",
  category: "Group",
  ownerOnly: false,

  // Runs on EVERY message
  onMessage: async ({ sock, m, from, sender }) => {
    try {
      if (!from?.endsWith("@g.us")) return;
      if (!loadDB()[from]) return;
      if (m?.key?.fromMe) return;

      const ctx = getContext(m);
      const isForwarded = !!(ctx.isForwarded || ctx.forwardingScore > 0);
      if (!isForwarded) return;

      const attacker = sender || m.key.participant || m.key.remoteJid;
      console.log(`[ANTIFORWARD] Forwarded from ${attacker} in ${from}`);

      // 1. Delete forwarded message
      try { await sock.sendMessage(from, { delete: m.key }); } catch {}

      // 2. Don't punish admins
      let isAdmin = false;
      try {
        const meta = await sock.groupMetadata(from);
        const p = meta.participants.find(x => digits(x.id) === digits(attacker) || digits(x.lid) === digits(attacker));
        isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
      } catch {}
      if (isAdmin) return;

      await sock.sendMessage(from, { text: `🚫 *ANTI FORWARD*\n\n@${digits(attacker)} Forwarded messages are not allowed here.\nYour message was deleted.`, mentions: [attacker] }).catch(() => {});
    } catch (e) { console.log("[ANTIFORWARD]", e.message); }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};

    if (!from.endsWith("@g.us")) return reply("❌ Only in groups");

    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(from);
      const p = meta.participants.find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
      isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
    } catch {}
    const isOwnerCheck = isOwner || m?.key?.fromMe || [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(digits(sender));
    if (!isAdmin && !isOwnerCheck) return reply("❌ Only group admin can use this");

    const input = (args[0] || "").toLowerCase();
    const db = loadDB();
    const on = !!db[from];

    if (input !== "on" && input !== "off") {
      return reply(`🚫 *ANTIFORWARD: ${on ? "ON ✅" : "OFF ❌"}*\n\n.antiforward on - Block forwarded messages in THIS group\n.antiforward off - Allow forwarded messages`);
    }

    if (input === "on") db[from] = true; else delete db[from];
    saveDB(db);
    return reply(`🚫 Antiforward ${input === "on" ? "ENABLED ✅ for THIS group" : "DISABLED ❌"}\n\n${input === "on" ? "Forwarded messages will be deleted." : ""}`);
  }
};
