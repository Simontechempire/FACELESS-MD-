"use strict";
// Commands/welcome.js - FACELESS X MD - Welcome & Goodbye - OFF by default
// .welcome on / off - .goodbye on / off
// One file only. Attaches engine via onMessage, because your loader calls onMessage for all commands.

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "wlc.json");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function loadDB() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function saveDB(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function getChat(jid) { return loadDB()[jid] || { welcome: false, goodbye: false }; }
function setChat(jid, data) {
  const db = loadDB();
  db[jid] = { welcome: false, goodbye: false, ...(db[jid] || {}), ...data };
  saveDB(db);
  return db[jid];
}

function welcomeText(user, groupName, count) {
  return `╭━━━〔 ✨ NEW MEMBER 〕━━━╮\n\n   🦋 WELCOME TO THE FAMILY 🦋\n\n  👤 Name: @${user}\n  🌸 Group: ${groupName}\n  💌 Member: ${count}\n\n  🎉 A fresh face, a new vibe!\n  📌 Read the group rules.\n  🤝 Respect every member.\n  💬 Stay active and have fun.\n\n  ❤️ MAKE YOURSELF AT HOME!\n\n╰━━━━━━━━━━━━━━━━━━╯`;
}
function goodbyeText(user, groupName) {
  return `╭━━━〔 🥀 MEMBER LEFT 〕━━━╮\n\n      💔 GOODBYE & TAKE CARE 💔\n\n  👤 Name: @${user}\n  🌸 Group: ${groupName}\n\n  😔 Someone has left the family.\n  🌹 Thanks for being part of us.\n  💫 Wishing you happiness and success.\n\n       ❤️ UNTIL WE MEET AGAIN!\n\n╰━━━━━━━━━━━━━━━━━━╯`;
}

// FIX: Attach via onMessage, not attachEngine - your loader never calls attachEngine
function attach(sock) {
  if (!sock || !sock.ev) return;
  if (sock.__wlcLoaded) return;
  sock.__wlcLoaded = true;

  sock.ev.on("group-participants.update", async (update) => {
    try {
      const jid = update.id;
      if (!jid || !jid.endsWith("@g.us")) return;
      const cfg = loadDB()[jid];
      if (!cfg) return;
      if (!cfg.welcome && !cfg.goodbye) return;

      let groupName = "Group";
      let count = 0;
      try {
        const meta = await sock.groupMetadata(jid);
        groupName = meta.subject || "Group";
        count = meta.participants?.length || 0;
      } catch {}

      for (const p of update.participants || []) {
        const num = digits(p);
        let pp = null;
        try { pp = await sock.profilePictureUrl(p, "image"); } catch {}

        if (update.action === "add" && cfg.welcome) {
          const txt = welcomeText(num, groupName, count);
          if (pp) await sock.sendMessage(jid, { image: { url: pp }, caption: txt, mentions: [p] }).catch(() => sock.sendMessage(jid, { text: txt, mentions: [p] }));
          else await sock.sendMessage(jid, { text: txt, mentions: [p] }).catch(() => {});
        }
        if ((update.action === "remove" || update.action === "leave") && cfg.goodbye) {
          const txt = goodbyeText(num, groupName);
          if (pp) await sock.sendMessage(jid, { image: { url: pp }, caption: txt, mentions: [p] }).catch(() => sock.sendMessage(jid, { text: txt, mentions: [p] }));
          else await sock.sendMessage(jid, { text: txt, mentions: [p] }).catch(() => {});
        }
      }
    } catch (e) { console.log("[WLC]", e.message); }
  });
  console.log("[WLC] Welcome & Goodbye loaded - OFF by default");
}

function getCmdName(m) {
  const raw = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
  return raw.trim().split(/\s+/)[0].replace(/^[.!\/]/, "").toLowerCase();
}

module.exports = {
  name: "welcome",
  aliases: ["gcwelcome", "gcgoodbye", "goodbye", "wlc"],
  desc: "Welcome & Goodbye - OFF by default, per group",
  category: "Group",
  ownerOnly: false,

  onMessage: async ({ sock }) => { attach(sock); },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};
    attach(sock);

    if (!from.endsWith("@g.us")) return reply("❌ Only works in groups");

    // Admin check - real, not hardcoded number
    let isAdmin = false;
    try {
      const meta = await sock.groupMetadata(from);
      const base = digits(sender);
      const p = meta.participants.find(x => digits(x.id) === base || digits(x.lid) === base);
      isAdmin = !!(p?.admin === "admin" || p?.admin === "superadmin");
    } catch {}
    const isOwnerCheck = isOwner || m?.key?.fromMe || [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).includes(digits(sender));
    if (!isAdmin && !isOwnerCheck) return reply("❌ Only admin can use this");

    const cmd = getCmdName(m);
    const input = (args[0] || "").toLowerCase();
    const cfg = getChat(from);
    const isGoodbye = cmd === "goodbye" || cmd === "gcgoodbye";
    const key = isGoodbye ? "goodbye" : "welcome";
    const label = isGoodbye ? "🥀 Goodbye" : "🎀 Welcome";

    if (!input) return reply(`${label}: ${cfg[key] ? "ON ✅" : "OFF ❌"}\n\n.${isGoodbye ? "goodbye" : "welcome"} on - ON for THIS group only\n.${isGoodbye ? "goodbye" : "welcome"} off - OFF`);
    if (input !== "on" && input !== "off") return reply(`Usage: .${isGoodbye ? "goodbye" : "welcome"} on / off`);

    setChat(from, { [key]: input === "on" });
    return reply(`${label} ${input === "on" ? "ENABLED ✅ for THIS group only" : "DISABLED ❌"}`);
  }
};
