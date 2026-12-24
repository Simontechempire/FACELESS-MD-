"use strict";
// Commands/wlc.js - FACELESS X MD - Welcome & Goodbye - OFF by default
// .welcome on / off - .goodbye on / off
// REAL ENGINE INSIDE THIS FILE ONLY - no sessionManager edit needed
// Join = welcome instantly, no delay. Image = GC PFP at top.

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
  return `╭─❏ 𖥂𖥂「 WELCOME 」𖥂𖥂
│
│  🦋 𝐖𝐄𝐋𝐂𝐎𝐌𝐄 𝐓𝐎 𝐓𝐇𝐄 𝐅𝐀𝐌𝐈𝐋𝐘 🦋
│
│  👤 Name: @${user}
│  🌸 Group: ${groupName}
│  💌 Member: #${count}
│
│  🎉 A fresh face, a new vibe!
│  📌 Read the group rules.
│  🤝 Respect every member.
│  💬 Stay active and have fun.
│
│  ❤️ 𝐌𝐀𝐊𝐄 𝐘𝐎𝐔𝐑𝐒𝐄𝐋𝐅 𝐀𝐓 𝐇𝐎𝐌𝐄!
╰───────────────
> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 𝐅𝐚𝐜𝐞𝐥𝐞𝐬𝐬`;
}

function goodbyeText(user, groupName) {
  return `╭─❏ 𖥂𖥂「 GOODBYE 」𖥂𖥂
│
│  💔 𝐆𝐎𝐎𝐃𝐁𝐘𝐄 & 𝐓𝐀𝐊𝐄 𝐂𝐀𝐑𝐄 💔
│
│  👤 Name: @${user}
│  🌸 Group: ${groupName}
│
│  😔 Someone has left the family.
│  🌹 Thanks for being part of us.
│  💫 Wishing you happiness and success.
│
│  ❤️ 𝐔𝐍𝐓𝐈𝐋 𝐖𝐄 𝐌𝐄𝐄𝐓 𝐀𝐆𝐀𝐈𝐍!
╰───────────────
> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 𝐅𝐚𝐜𝐞𝐥𝐞𝐬𝐬`;
}

// ===== REAL ENGINE - attaches once per sock =====
function attach(sock) {
  if (!sock || !sock.ev) return;
  if (sock.__wlcLoaded) return;
  sock.__wlcLoaded = true;

  sock.ev.on("group-participants.update", async (update) => {
    try {
      const jid = update.id;
      if (!jid || !jid.endsWith("@g.us")) return;
      if (!update.participants?.length) return;
      if (update.action !== "add" && update.action !== "remove" && update.action !== "leave") return;

      const cfg = loadDB()[jid];
      if (!cfg) return;
      if (update.action === "add" && !cfg.welcome) return;
      if ((update.action === "remove" || update.action === "leave") && !cfg.goodbye) return;

      // NO DELAY - fetch everything in parallel, don't wait one by one
      const [meta, gcPfp] = await Promise.all([
        sock.groupMetadata(jid).catch(() => null),
        sock.profilePictureUrl(jid, "image").catch(() => null) // GC PFP AT TOP
      ]);

      const groupName = meta?.subject || "Group";
      const count = meta?.participants?.length || 0;

      // Send for each joiner, don't block each other
      for (const p of update.participants) {
        const num = digits(p);
        const isJoin = update.action === "add";
        const txt = isJoin ? welcomeText(num, groupName, count) : goodbyeText(num, groupName);

        // GC PFP AT TOP - if GC has no PFP, fallback to member PFP, then text only
        let img = gcPfp;
        if (!img) {
          try { img = await sock.profilePictureUrl(p, "image"); } catch { img = null; }
        }

        if (img) {
          await sock.sendMessage(jid, { image: { url: img }, caption: txt, mentions: [p] }).catch(() => sock.sendMessage(jid, { text: txt, mentions: [p] }).catch(() => {}));
        } else {
          await sock.sendMessage(jid, { text: txt, mentions: [p] }).catch(() => {});
        }
      }
    } catch (e) { console.log("[WLC]", e.message); }
  });
  console.log("[WLC] Welcome & Goodbye engine loaded - OFF by default, GC PFP at top");
}

function getCmdName(m) {
  const raw = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
  return raw.trim().split(/\s+/)[0].replace(/^[.!\/]/, "").toLowerCase();
}

module.exports = {
  name: "welcome",
  aliases: ["gcwelcome", "gcgoodbye", "goodbye", "wlc"],
  desc: "Welcome & Goodbye - OFF by default, per group, GC PFP at top",
  category: "Group",
  ownerOnly: false,

  // Your loader calls onMessage for all commands - this is what attaches the engine
  // It runs on EVERY message, so engine attaches on first message after restart
  onMessage: async ({ sock }) => { attach(sock); },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    if (!config) config = {};
    attach(sock);

    if (!from.endsWith("@g.us")) return reply("❌ Only works in groups");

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

    // .welcome test - test instantly with your own PFP
    if (input === "test") {
      const meta = await sock.groupMetadata(from).catch(() => null);
      const gcPfp = await sock.profilePictureUrl(from, "image").catch(() => null);
      const txt = isGoodbye ? goodbyeText(digits(sender), meta?.subject || "Group") : welcomeText(digits(sender), meta?.subject || "Group", meta?.participants?.length || 0);
      if (gcPfp) await sock.sendMessage(from, { image: { url: gcPfp }, caption: txt, mentions: [sender] });
      else await sock.sendMessage(from, { text: txt, mentions: [sender] });
      return;
    }

    if (!input) return reply(`${label}: ${cfg[key] ? "ON ✅" : "OFF ❌"}\n\n.${isGoodbye ? "goodbye" : "welcome"} on - ON for THIS group only\n.${isGoodbye ? "goodbye" : "welcome"} off - OFF\n.${isGoodbye ? "goodbye" : "welcome"} test - test now`);
    if (input !== "on" && input !== "off") return reply(`Usage: .${isGoodbye ? "goodbye" : "welcome"} on / off / test`);

    setChat(from, { [key]: input === "on" });
    return reply(`${label} ${input === "on" ? "ENABLED ✅ for THIS group only" : "DISABLED ❌"}`);
  }
};
