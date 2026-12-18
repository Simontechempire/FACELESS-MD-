// Commands/autostatuslike.js - .autostatuslike on/off - Auto like status ANYWHERE
const fs = require("fs");
const path = require("path");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "auto.json");

function load() { try { return JSON.parse(fs.readFileSync(FILE, "utf8")); } catch { return {}; } }
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOn(chat, key) { const db = load(); return !!(db[chat]?.[key] || db["global"]?.[key]); }

function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}
function getLikeEmoji() {
  const db = load();
  return db["global"]?.autostatuslikeEmoji || "❤️";
}

// ─── ENGINE INSIDE THIS FILE - Likes status ANYWHERE ───
let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      if (!isOn("global", "autostatuslike") && !isOn("global", "autolike")) return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          if (m.key.fromMe) continue;

          const from = m.key.remoteJid || "";
          const msg = m.message;

          // 1. FRIENDS STATUS - status@broadcast
          const isStatusBroadcast = from === "status@broadcast";
          // 2. GROUP STATUS - Friend posts status in group
          const isGroupStatus = !!msg?.groupStatusMentionMessage;
          // 3. STATUS MENTION - Friend mentions you / group in status
          const isStatusMention = !!msg?.statusMentionMessage;

          if (!isStatusBroadcast && !isGroupStatus && !isStatusMention) continue;

          // ✅ LIKE IT - React ❤️ to status
          const emoji = getLikeEmoji();
          try {
            // For broadcast status, react must go to status@broadcast
            if (isStatusBroadcast) {
              await sock.sendMessage("status@broadcast", { react: { text: emoji, key: m.key } });
            } else {
              // For group / mention status, react in same chat
              await sock.sendMessage(from, { react: { text: emoji, key: m.key } });
            }
          } catch {}

          // ✅ ALSO VIEW IT - So like shows
          try { await sock.readMessages([m.key]); } catch {}

          console.log(`[AUTOSTATUSLIKE] Liked status ${emoji} from ${m.key.participant || from}`);
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ AUTOSTATUSLIKE ENGINE ATTACHED - ANYWHERE`);
}

module.exports = {
  name: "autostatuslike",
  aliases: ["autostatulike", "autolike", "statuslike", "autostatusreact"],
  desc: "Auto like status anywhere - friends, group status, mentions",
  category: "Auto",
  ownerOnly: true,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },
  onStatus: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    if (!isAnyOwner(sock, m, sender, config)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only bot owner can set autostatuslike.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const action = (args[0] || "").toLowerCase();
    const emojiArg = args[1] || null;

    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOSTATUSLIKE* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Auto Like Status ❤️*\n` +
        `┃ ╼⟡ Global: ${isOn("global", "autostatuslike") || isOn("global", "autolike") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Emoji: ${getLikeEmoji()}\n` +
        `┃ ╼⟡ Likes: Friends status ✅\n` +
        `┃ ╼⟡ Likes: Group status ✅\n` +
        `┃ ╼⟡ Likes: Status mentions ✅\n` +
        `┃ ╼⟡ Turn On: .autostatuslike on\n` +
        `┃ ╼⟡ Custom Emoji: .autostatuslike on 🔥\n` +
        `┃ ╼⟡ Turn Off: .autostatuslike off\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (action === "emoji") {
      if (!args[1]) return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOSTATUSLIKE FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Usage: .autostatuslike emoji 🔥\n┗━━━━━━━━━━━━━━━━━❍`);
      const db = load(); if (!db["global"]) db["global"] = {};
      db["global"].autostatuslikeEmoji = args[1]; save(db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOSTATUSLIKE EMOJI* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Emoji Updated*\n┃ ╼⟡ New Emoji: ${args[1]}\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    if (!["on", "off"].includes(action)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOSTATUSLIKE FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Usage*\n┃ ╼⟡ .autostatuslike on\n┃ ╼⟡ .autostatuslike on 🔥\n┃ ╼⟡ .autostatuslike off\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const db = load(); if (!db["global"]) db["global"] = {};
    db["global"]["autostatuslike"] = action === "on";
    db["global"]["autolike"] = action === "on"; // Same key as old auto.js
    if (emojiArg && /\p{Emoji}/u.test(emojiArg)) db["global"].autostatuslikeEmoji = emojiArg;
    save(db);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOSTATUSLIKE ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Auto Like Status ${getLikeEmoji()}*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Scope: ALL status ANYWHERE\n` +
      `┃ ╼⟡ Friends + Group Status + Mentions\n` +
      `┃ ╼⟡ Emoji: ${getLikeEmoji()}\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
