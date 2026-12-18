// Commands/autostatusview.js - .autostatusview on/off - Views status ANYWHERE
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

// ─── ENGINE FIXED - Views status ANYWHERE ───
let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      if (!isOn("global", "autostatusview") && !isOn("global", "autostatus")) return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          if (m.key.fromMe) continue;

          const from = m.key.remoteJid || "";
          const msg = m.message;

          // 1. FRIENDS STATUS - status@broadcast
          const isStatusBroadcast = from === "status@broadcast";

          // 2. GROUP STATUS - Friend posts status in group / mentions group in status
          // WhatsApp sends this as group message with groupStatusMentionMessage
          const isGroupStatus = !!msg?.groupStatusMentionMessage;

          // 3. STATUS MENTION - Friend mentions you / group in their status, sent to DM / Group
          const isStatusMention = !!msg?.statusMentionMessage;

          // 4. STATUS IN GROUP CHAT - status message forwarded / quoted in group
          const hasStatusContent = !!msg?.groupStatusMentionMessage?.message ||
            !!msg?.statusMentionMessage?.message;

          if (!isStatusBroadcast && !isGroupStatus && !isStatusMention && !hasStatusContent) continue;

          // ✅ VIEW IT - Mark as read = Seen 👀
          try { await sock.readMessages([m.key]); } catch {}

          // ✅ ALSO VIEW THE REAL STATUS MESSAGE INSIDE (for group status)
          try {
            const inner = msg?.groupStatusMentionMessage?.message || msg?.statusMentionMessage?.message;
            if (inner) {
              // inner key is same message, already read above, but try again for safety
              await sock.readMessages([{ ...m.key, id: m.key.id }]);
            }
          } catch {}

          console.log(`[AUTOSTATUSVIEW] Viewed status from ${m.key.participant || from}`);

        } catch {}
      }
    } catch {}
  });
  console.log(`✅ AUTOSTATUSVIEW ENGINE ATTACHED - ANYWHERE`);
}

module.exports = {
  name: "autostatusview",
  aliases: ["autostatus", "statusview", "autoviewstatus", "viewstatus"],
  desc: "Auto view status anywhere - friends, group status, mentions",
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
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *OWNER ONLY* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ Only bot owner can set autostatusview.\n┃ ╼⟡ 👑 You are not owner\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const action = (args[0] || "").toLowerCase();
    if (!action) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃💨  🔥 *AUTOSTATUSVIEW* 🔥\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃✧ *Auto View Status 👀*\n` +
        `┃ ╼⟡ Global: ${isOn("global", "autostatusview") || isOn("global", "autostatus") ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ╼⟡ Views: Friends status ✅\n` +
        `┃ ╼⟡ Views: Group status ✅\n` +
        `┃ ╼⟡ Views: Status mentions ✅\n` +
        `┃ ╼⟡ Turn On: .autostatusview on\n` +
        `┃ ╼⟡ Turn Off: .autostatusview off\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }
    if (!["on", "off"].includes(action)) {
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃💨  🔥 *AUTOSTATUSVIEW FAILED* 🔥\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *Usage*\n┃ ╼⟡ .autostatusview on\n┃ ╼⟡ .autostatusview off\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    const db = load(); if (!db["global"]) db["global"] = {};
    db["global"]["autostatusview"] = action === "on";
    db["global"]["autostatus"] = action === "on";
    save(db);

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍\n` +
      `┃💨  🔥 *AUTOSTATUSVIEW ${action === "on" ? "ON" : "OFF"}* 🔥\n` +
      `┗━━━━━━━━━━━━━━━━━❍\n` +
      `┃✧ *Auto View Status 👀*\n` +
      `┃ ╼⟡ Status: ${action === "on" ? "✅ ON" : "❌ OFF"}\n` +
      `┃ ╼⟡ Scope: ALL status ANYWHERE\n` +
      `┃ ╼⟡ Friends + Group Status + Mentions\n` +
      `┗━━━━━━━━━━━━━━━━━❍`
    );
  }
};
