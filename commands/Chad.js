"use strict";
// Commands/antichannelforward.js - FACELESS X MD - ANTI CHANNEL FORWARD
// .antichannelforward on / off - Group only, Admin only
// Blocks messages forwarded FROM A CHANNEL / NEWSLETTER only
// Normal ping forwards from friends still allowed

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "antichannelforward.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function loadDB() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function saveDB(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

module.exports = {
  name: "antichannelforward",
  aliases: ["antichannel", "antichannelpost", "nochannelfwd"],
  desc: "Block channel forwarded messages",
  category: "Group",
  ownerOnly: false,

  onMessage: async ({ sock, m, from, sender }) => {
    try {
      if (!from?.endsWith("@g.us")) return;
      if (!loadDB()[from]) return;
      if (m?.key?.fromMe) return;

      const ctx = getContext(m);

      // REAL channel forward signature - only this is channel
      const ch = ctx.forwardedNewsletterMessageInfo;
      const isChannelForward = !!(ch?.newsletterJid || ch?.serverMessageId || ctx.forwardedNewsletterMessageInfo);
      if (!isChannelForward) return;

      const attacker = sender || m.key.participant || m.key.remoteJid;
      const channelName = ch?.newsletterName || "Unknown Channel";
      console.log(`[ANTICHANNELFWD] ${channelName} from ${attacker} in ${from}`);

      // 1. Delete channel forward
      try { await sock.sendMessage(from, { delete: m.key }); } catch {}

      // 2. Don't punish admins
      let isAdmin = false;
      try {
        const meta = await sock.groupMetadata(from);
        const p = meta.participants.find(x => digits(x.id) === digits(attacker) || digits(x.lid) === digits(attacker));
        isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
      } catch {}
      if (isAdmin) return;

      await sock.sendMessage(from, { text: `📢 *ANTI CHANNEL FORWARD*\n\n@${digits(attacker)} Channel forwards are not allowed here.\n📢 Channel: ${channelName}\nYour message was deleted.`, mentions: [attacker] }).catch(() => {});
    } catch (e) { console.log("[ANTICHANNELFWD]", e.message); }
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
      return reply(`📢 *ANTI CHANNEL FORWARD: ${on ? "ON ✅" : "OFF ❌"}*\n\n.antichannelforward on - Block channel forwards in THIS group\n.antichannelforward off - Allow channel forwards\n\nNormal forwards from friends still allowed.`);
    }

    if (input === "on") db[from] = true; else delete db[from];
    saveDB(db);
    return reply(`📢 Antichannelforward ${input === "on" ? "ENABLED ✅ for THIS group" : "DISABLED ❌"}\n\n${input === "on" ? "Messages forwarded from Channels will be deleted." : ""}`);
  }
};
