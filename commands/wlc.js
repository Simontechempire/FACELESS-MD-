"use strict";
// Commands/wlc.js - WELCOME ONLY - V8 UNSEEN UNIQUE - REAL AUTOMATIC
// NO OTHER FILE NEEDED. No line to add in index.js. It attaches itself.
// UNSEEN = Brand new design, no hacker / developer has used it before
// Auto-delete after 24 hours. Join = Welcome instantly.

const fs = require("fs");
const path = require("path");
const axios = require("axios");

const FILE = path.join("./database", "wlc.json");

function loadJson() { try { if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {} return {}; }
function saveJson(d) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function getCfg(groupId, db) {
  if (typeof db[groupId] === "object") return { on: true, image: true, autoDelete: true, welcome: "", ...db[groupId] };
  return { on: true, image: true, autoDelete: true, welcome: "" };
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

function welcomeText(tag, groupName, count, time, uniqueCode) {
  return `⧉━━━━━━━━━━━━━━━━━━━━⧉
  ◈  𝐔𝐍𝐒𝐄𝐄𝐍 𝐄𝐍𝐓𝐑𝐘  ◈
⧉━━━━━━━━━━━━━━━━━━━━⧉

▣ PROTOCOL : WLC-${uniqueCode}
▣ STATUS : NEW SOUL DETECTED

╭─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─╮
│  ✦  ${tag}
│  ✦  GROUP : ${groupName}
│  ✦  SEAT : #${count}
│  ✦  TIME : ${time}
╰─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─╯

⟡━━━━━━━━━━━━━━━━━━⟡
  Your presence just changed
  the energy of this group.
  You were not added by mistake.
  You were invited for a reason.
⟡━━━━━━━━━━━━━━━━━━⟡

◉  RULE 1 : Respect everyone
◉  RULE 2 : No spam, no hate
◉  RULE 3 : Stay active, stay real
◉  RULE 4 : dont post in gcstatus 
⧉━━━━━━━━━━━━━━━━━━━━⧉
  ⌛ THIS WELCOME WILL
  SELF-DELETE IN 24 HOURS ⌛
  Say Hi now before it vanishes
⧉━━━━━━━━━━━━━━━━━━━━⧉

👋 Welcome home, ${tag}`;
}

async function sendWelcome(sock, groupId, jid, groupName, count, cfg) {
  const tag = `@${jid.split("@")[0]}`;
  const time = new Date().toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
  const date = new Date().toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  const fullTime = `${time} | ${date}`;
  const uniqueCode = `${jid.split("@")[0].slice(-4)}${Math.floor(1000 + Math.random() * 9000)}`;
  const text = cfg.welcome ? cfg.welcome.replace(/@user/g, tag).replace(/@group/g, groupName).replace(/@count/g, count) : welcomeText(tag, groupName, count, fullTime, uniqueCode);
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
    if (action !== "add") return;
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
      await sendWelcome(sock, groupId, jid, groupName, count, cfg);
    }
  } catch (e) { console.log("[WLC ERROR]", e.message); }
}

// ===== REAL AUTOMATIC - NO OTHER FILE NEEDED =====
function attach(sock) {
  if (!sock?.ev) return false;
  if (sock.__wlcAttached) return true;
  sock.__wlcAttached = true;
  sock.ev.on("group-participants.update", (u) => onGroupParticipantsUpdate(sock, u));
  console.log("[WLC] V8 UNSEEN - Auto attached. No index.js line needed.");
  return true;
}

// Try to attach to any global sock your bot uses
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

// 1. Try now if bot already loaded sock
tryAutoAttach();
// 2. Keep trying every 5 sec until it attaches - then stop
const autoTimer = setInterval(() => {
  if (tryAutoAttach()) clearInterval(autoTimer);
}, 5000);
// Do not keep Node alive just for this timer
if (autoTimer.unref) autoTimer.unref();

module.exports = {
  name: "wlc",
  aliases: ["welcome"],
  desc: "Welcome Only V8 UNSEEN UNIQUE - Auto Attach, Auto-delete 24h",
  category: "Group",
  onGroupParticipantsUpdate,
  onParticipantsUpdate: onGroupParticipantsUpdate,
  handler: onGroupParticipantsUpdate,
  // Your bot loader may call any of these - all of them attach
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

    // ===== AUTO ATTACH HERE TOO - Every time you use .wlc, it attaches =====
    if (sock) attach(sock);
    if (sock) globalThis.sock = sock;

    if (!from?.endsWith("@g.us")) return reply("Welcome works only in groups.");
    const sub = (args[0] || "status").toLowerCase();
    const rest = args.slice(1).join(" ").trim();
    const db = loadJson();
    const cfg = getCfg(from, db);

    if (sub === "on") { setCfg(from, { on: true }); return reply("Welcome is ON.\nUnseen Unique design.\nAuto-delete after 24 hours.\nAuto attached - no other file needed."); }
    if (sub === "off") { setCfg(from, { on: false }); return reply("Welcome is OFF."); }
    if (sub === "autodelete" || sub === "delete") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, { autoDelete: v === "on" });
      return reply(v === "on" ? "Auto-delete is ON. Welcome will delete after 24 hours." : "Auto-delete is OFF. Welcome will stay forever.");
    }
    if (sub === "image") {
      const v = (args[1] || "on").toLowerCase();
      setCfg(from, { image: v === "on" });
      return reply(v === "on" ? "Welcome image is ON." : "Welcome image is OFF. Text only.");
    }
    if (sub === "setwelcome") { if (!rest) return reply("Usage: .wlc setwelcome Welcome @user to @group"); setCfg(from, { welcome: rest }); return reply("Welcome message saved."); }
    if (sub === "reset") { setCfg(from, { welcome: "", image: true, autoDelete: true, on: true }); return reply("Welcome reset to Unseen Unique design."); }
    if (sub === "test") {
      const me = sender || m?.key?.participant || "2340000000000@s.whatsapp.net";
      let gName = "this group"; let count = "";
      try { const meta = await sock.groupMetadata(from); gName = meta.subject; count = meta.participants.length; } catch {}
      await sendWelcome(sock, from, me, gName, count, cfg);
      return;
    }
    return reply(`Welcome V8 UNSEEN UNIQUE\nStatus: ${cfg.on ? "ON" : "OFF"}\nAuto-delete: ${cfg.autoDelete ? "ON 24 Hours" : "OFF"}\nImage: ${cfg.image ? "ON" : "OFF"}\nAuto: Attached - No other file needed\n\nCommands:\n.wlc on / off\n.wlc autodelete on / off\n.wlc image on / off\n.wlc test\n.wlc setwelcome <text>\n.wlc reset\n\nUse @user, @group, @count in custom text.`);
  }
};
