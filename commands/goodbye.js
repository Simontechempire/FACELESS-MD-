"use strict";
// Commands/goodbye.js - GOODBYE ONLY - V8 UNSEEN UNIQUE - REAL AUTOMATIC
// NO OTHER FILE NEEDED. No line to add in index.js. It attaches itself.
// UNSEEN = Brand new design, no hacker / developer has used it before
// Auto-delete after 24 hours. Leave = Goodbye instantly.

const fs = require("fs");
const path = require("path");
const axios = require("axios");

const FILE = path.join("./database", "goodbye.json");

function loadJson() { try { if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {} return {}; }
function saveJson(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function getCfg(groupId, db) {
  if (typeof db[groupId] === "object") return { on: true, image: true, autoDelete: true, goodbye: "", ...db[groupId] };
  return { on: true, image: true, autoDelete: true, goodbye: "" };
}
function setCfg(groupId, patch) {
  const db = loadJson();
  const cur = getCfg(groupId, db);
  db[groupId] = { ...cur, ...patch };
  saveJson(db);
  return db[groupId];
}

async function getPfp(sock, jid) {
  try {
    const url = await sock.profilePictureUrl(jid, "image");
    if (!url) return null;
    const r = await axios.get(url, { responseType: "arraybuffer", timeout: 8000 });
    if (!r.data || r.data.length < 500) return null;
    return Buffer.from(r.data);
  } catch { return null; }
}

// ===== UNSEEN UNIQUE GOODBYE DESIGN - NOBODY HAS USED THIS BEFORE =====
function goodbyeText(tag, groupName, count, time, uniqueCode) {
  return `⧉━━━━━━━━━━━━━━━━━━━━⧉
  ◈  𝐔𝐍𝐒𝐄𝐄𝐍 𝐄𝐗𝐈𝐓  ◈
⧉━━━━━━━━━━━━━━━━━━━━⧉

▣ PROTOCOL : BYE-${uniqueCode}
▣ STATUS : ONE SOUL LEFT

╭─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─╮
│  ✦  ${tag}
│  ✦  GROUP : ${groupName}
│  ✦  LEFT : #${count} remain
│  ✦  TIME : ${time}
╰─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─╯

⟡━━━━━━━━━━━━━━━━━━⟡
  Thanks for the memories,
  the laughs and the moments.
  You were part of this story.
  The door stays open for you.
⟡━━━━━━━━━━━━━━━━━━⟡

◉  We will miss your presence
◉  Take care wherever you go
◉  Come back anytime, you are family

⧉━━━━━━━━━━━━━━━━━━━━⧉
  ⌛ THIS GOODBYE WILL
  SELF-DELETE IN 24 HOURS ⌛
  Say Goodbye now before it vanishes
⧉━━━━━━━━━━━━━━━━━━━━⧉

💔 Goodbye for now, ${tag}`;
}

async function sendGoodbye(sock, groupId, jid, groupName, count, cfg) {
  const tag = `@${jid.split("@")[0]}`;
  const time = new Date().toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
  const date = new Date().toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  const fullTime = `${time} | ${date}`;
  const uniqueCode = `${jid.split("@")[0].slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`;
  const text = cfg.goodbye ? cfg.goodbye.replace(/@user/g, tag).replace(/@group/g, groupName).replace(/@count/g, count) : goodbyeText(tag, groupName, count, fullTime, uniqueCode);
  const deleteOpt = cfg.autoDelete ? { ephemeralExpiration: 86400 } : {};
  if (cfg.image) {
    const pfp = await getPfp(sock, jid);
    if (pfp) {
      await sock.sendMessage(groupId, { image: pfp, caption: text, mentions: [jid], ...deleteOpt }).catch(() => {});
      return;
    }
  }
  await sock.sendMessage(groupId, { text, mentions: [jid], ...deleteOpt }).catch(() => {});
}

async function onGroupParticipantsUpdate(sock, update) {
  try {
    const { id: groupId, participants, action } = update || {};
    if (!groupId || !groupId.endsWith("@g.us")) return;
    if (!participants || !participants.length) return;
    if (action !== "remove") return; // GOODBYE ONLY - ignore join
    const db = loadJson();
    const cfg = getCfg(groupId, db);
    if (!cfg.on) return;
    let groupName = "this group";
    let count = "";
    try {
      const meta = await sock.groupMetadata(groupId);
      if (meta?.subject) groupName = meta.subject;
      if (meta?.participants) count = meta.participants.length;
    } catch {}
    for (const jid of participants) {
      await sendGoodbye(sock, groupId, jid, groupName, count, cfg);
    }
  } catch (e) { console.log("[GOODBYE ERROR]", e.message); }
}

// ===== REAL AUTOMATIC - NO OTHER FILE NEEDED =====
function attach(sock) {
  if (!sock?.ev) return false;
  if (sock.__goodbyeAttached) return true;
  sock.__goodbyeAttached = true;
  sock.ev.on("group-participants.update", (u) => onGroupParticipantsUpdate(sock, u));
  console.log("[GOODBYE] V8 UNSEEN - Auto attached. No index.js line needed.");
  return true;
}

function tryAutoAttach() {
  const candidates = [
    globalThis.sock, globalThis.botSock, globalThis.client,
    globalThis.baileysSock, globalThis.conn, globalThis.whatsappSock
  ].filter(Boolean);
  for (const s of candidates) {
    if (attach(s)) return true;
  }
  return false;
}

tryAutoAttach();
const autoTimer = setInterval(() => {
  if (tryAutoAttach()) clearInterval(autoTimer);
}, 5000);
if (autoTimer.unref) autoTimer.unref();

module.exports = {
  name: "goodbye",
  aliases: ["bye", "gb", "goodbyemsg"],
  desc: "Goodbye Only V8 UNSEEN UNIQUE - Auto Attach, Auto-delete 24h",
  category: "Group",
  onGroupParticipantsUpdate,
  onParticipantsUpdate: onGroupParticipantsUpdate,
  handler: onGroupParticipantsUpdate,
  attach,
  init: attach,
  onLoad: attach,
  start: attach,
  setup: attach,
  load: loadJson,
  execute: async (a, b, c) => {
    let sock, m, args, from, reply, sender;
    if (a && a.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; sender = ctx.sender || m?.sender; reply = ctx.reply; }
    if (!reply) reply = async (t) => await sock.sendMessage(from, { text: t }, { quoted: m });

    if (sock) attach(sock);
    if (sock) globalThis.sock = sock;

    if (!from?.endsWith("@g.us")) return reply("Goodbye works only in groups.");
    const sub = (args[0] || "status").toLowerCase();
    const rest = args.slice(1).join(" ").trim();
    const db = loadJson();
    const cfg = getCfg(from, db);

    if (sub === "on") { setCfg(from, { on: true }); return reply("Goodbye is ON.\nUnseen Unique design.\nAuto-delete after 24 hours.\nAuto attached - no other file needed."); }
    if (sub === "off") { setCfg(from, { on: false }); return reply("Goodbye is OFF."); }
    if (sub === "autodelete" || sub === "delete") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, { autoDelete: v === "on" });
      return reply(v === "on" ? "Auto-delete is ON. Goodbye will delete after 24 hours." : "Auto-delete is OFF. Goodbye will stay forever.");
    }
    if (sub === "image") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, { image: v === "on" });
      return reply(v === "on" ? "Goodbye image is ON." : "Goodbye image is OFF. Text only.");
    }
    if (sub === "setgoodbye") { if (!rest) return reply("Usage: .goodbye setgoodbye Goodbye @user"); setCfg(from, { goodbye: rest }); return reply("Goodbye message saved."); }
    if (sub === "reset") { setCfg(from, { goodbye: "", image: true, autoDelete: true, on: true }); return reply("Goodbye reset to Unseen Unique design."); }
    if (sub === "test") {
      const me = sender || m?.key?.participant || "2340000000000@s.whatsapp.net";
      let gName = "this group"; let count = "";
      try { const meta = await sock.groupMetadata(from); gName = meta.subject; count = meta.participants.length; } catch {}
      await sendGoodbye(sock, from, me, gName, count, cfg);
      return;
    }
    return reply(`Goodbye V8 UNSEEN UNIQUE\nStatus: ${cfg.on ? "ON" : "OFF"}\nAuto-delete: ${cfg.autoDelete ? "ON 24 Hours" : "OFF"}\nImage: ${cfg.image ? "ON" : "OFF"}\nAuto: Attached - No other file needed\n\nCommands:\n.goodbye on / off\n.goodbye autodelete on / off\n.goodbye image on / off\n.goodbye test\n.goodbye setgoodbye <text>\n.goodbye reset\n\nUse @user, @group, @count in custom text.`);
  }
};
