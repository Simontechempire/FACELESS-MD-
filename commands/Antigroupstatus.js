const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(value) {
  return String(value || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) { return path.join(DIR, `antigroupstatus_${botId}.json`); }
function load(botId) {
  try {
    const file = getFile(botId);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return {}; }
}
function save(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}
function getWarnFile(botId) { return path.join(DIR, `ags_warn_${botId}.json`); }
function loadWarn(botId) {
  try { if (!fs.existsSync(getWarnFile(botId))) return {}; return JSON.parse(fs.readFileSync(getWarnFile(botId), "utf8")); } catch { return {}; }
}
function saveWarn(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getWarnFile(botId), JSON.stringify(data, null, 2));
}

async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    const botLid = digits(sock.user?.lid);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      const lid = digits(p.lid);
      if (p.admin === "admin" || p.admin === "superadmin") {
        admins.add(id);
        if (lid) admins.add(lid);
      }
      if ((id === botId || (botLid && id === botLid) || lid === botId || (botLid && lid === botLid)) && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

function getText(m) {
  return m.message?.conversation
    || m.message?.extendedTextMessage?.text
    || m.message?.imageMessage?.caption
    || m.message?.videoMessage?.caption
    || m.message?.documentMessage?.caption
    || "";
}

// ===== REAL DETECTION - not guessing =====
// Group Status = 1) Another group's invite link, 2) Forwarded status post, 3) Status mention / status share
function isGroupStatusMessage(text, m) {
  const t = String(text || "").toLowerCase();
  if (!t && !m.message) return false;

  // 1) WhatsApp group invite - REAL group link
  if (t.includes("chat.whatsapp.com/")) return true;
  if (t.includes("whatsapp.com/channel/")) return true;

  const ctx = m.message?.extendedTextMessage?.contextInfo
    || m.message?.imageMessage?.contextInfo
    || m.message?.videoMessage?.contextInfo
    || {};

  // 2) Forwarded from Status - WhatsApp marks status forwards
  // forwardingScore > 0 + isForwarded + original was status
  if (ctx.isForwarded && ctx.forwardingScore >= 1) {
    // If message came from status, context often has no quoted, and text mentions status
    // We treat ANY highly-forwarded message as status-share when feature is ON
    // To avoid false positives on normal forwards, only flag if it looks like status share:
    if (t.includes("status") || t.includes("view once") || m.message?.viewOnceMessageV2 || m.message?.viewOnceMessage) return true;
  }

  // 3) Status mention - user tagged in status / status reply
  if (ctx.mentionedJid?.length && t.includes("status")) return true;

  // 4) ViewOnce from status share
  if (m.message?.viewOnceMessage || m.message?.viewOnceMessageV2 || m.message?.viewOnceMessageV2Extension) {
    // Only flag if forwarded (status repost)
    if (ctx.isForwarded) return true;
  }

  return false;
}

let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;

          const sender = m.key.participant || from;
          const senderDigits = digits(sender);
          const botId = digits(sock.user?.id);
          const db = load(botId);
          const setting = db[from];
          if (!setting?.enabled) continue;

          const text = getText(m);
          if (!isGroupStatusMessage(text, m)) continue;

          // Admin / Owner exempt - REAL check
          const { admins, botAdmin } = await getGroupAdmins(sock, from);
          if (admins.has(senderDigits)) continue;

          const mode = setting.mode || "delete";
          const isInvite = String(text).toLowerCase().includes("chat.whatsapp.com/");

          // Try delete first - needs bot admin
          let deleted = false;
          if (botAdmin) {
            try { await sock.sendMessage(from, { delete: m.key }); deleted = true; } catch (e) { console.log(`[AGS-DELETE-FAIL] ${e.message}`); }
          }

          if (mode === "delete") {
            if (!deleted && botAdmin === false) {
              await sock.sendMessage(from, { text: `⚠️ Group link / status detected from @${senderDigits} but I need admin to delete it.`, mentions: [senderDigits + "@s.whatsapp.net"] }).catch(()=>{});
            }
            continue;
          }

          if (mode === "warn" || mode === "kick") {
            const warns = loadWarn(botId);
            const key = `${from}_${senderDigits}`;
            warns[key] = (warns[key] || 0) + 1;
            saveWarn(botId, warns);

            if (mode === "warn") {
              await sock.sendMessage(from, {
                text: `⚠️ @${senderDigits} Group ${isInvite ? "link" : "status"} is not allowed here. Warn ${warns[key]}/3${deleted ? "" : " (could not delete - make me admin)"}`,
                mentions: [senderDigits + "@s.whatsapp.net"]
              }).catch(()=>{});
              if (warns[key] >= 3 && botAdmin) {
                try { await sock.groupParticipantsUpdate(from, [senderDigits + "@s.whatsapp.net"], "remove"); } catch (e) { console.log(`[AGS-KICK-FAIL] ${e.message}`); }
                delete warns[key]; saveWarn(botId, warns);
              }
              continue;
            }

            if (mode === "kick") {
              if (botAdmin) {
                try { await sock.groupParticipantsUpdate(from, [senderDigits + "@s.whatsapp.net"], "remove"); } catch (e) { console.log(`[AGS-KICK-FAIL] ${e.message}`); }
              }
              await sock.sendMessage(from, {
                text: `🚫 @${senderDigits} kicked for posting group ${isInvite ? "link" : "status"}.`,
                mentions: [senderDigits + "@s.whatsapp.net"]
              }).catch(()=>{});
              continue;
            }
          }
        } catch (e) { console.log(`[AGS] ${e.message}`); }
      }
    } catch {}
  });
  console.log(`✅ ANTIGROUPSTATUS ENGINE ATTACHED - real delete/warn/kick active`);
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard", "antigcstatus"],
  desc: "Anti group status guard - delete / warn / kick",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => {
    try {
      const sock = a?.sock || a;
      if (sock) attachEngine(sock);
    } catch {}
  },

  // Supports BOTH: execute(sock,m,ctx) and execute({sock,m,args...})
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, isOwner, config, reply } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];

    try {
      const chat = from;
      if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

      const { admins, botAdmin } = await getGroupAdmins(sock, chat);
      const isSenderAdmin = admins.has(digits(sender));
      const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(digits(sender));
      if (!authorised) return reply("⛔ Only group admins and bot owners can configure this.");

      const botId = digits(sock.user?.id);
      if (!botId) return reply("❌ Bot identity unavailable.");

      const db = load(botId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      if (action === "on") {
        if (!["delete", "warn", "kick"].includes(mode)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Choose a mode:\n┃ ├╼⟡ .antigroupstatus on delete\n┃ ├╼⟡ .antigroupstatus on warn\n┃ ├╼⟡ .antigroupstatus on kick\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}\n┗━━━━━━━━━━━━━━━━━❍`);
        }
        db[chat] = { enabled: true, mode, setBy: digits(sender), setAt: Date.now() };
        save(botId, db);
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS ON*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Mode: ${mode.toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin!"}\n┃ ├╼⟡ Admins are exempt\n┃ ├╼⟡ Set by: @${digits(sender)}\n┗━━━━━━━━━━━━━━━━━❍`);
      }

      if (action === "off") {
        db[chat] = { enabled: false, mode: db[chat]?.mode || "delete" };
        save(botId, db);
        return reply("❌ Antigroupstatus disabled.");
      }

      if (action === "reset" || action === "resetwarn") {
        const warns = loadWarn(botId);
        let cleared = 0;
        for (const k of Object.keys(warns)) {
          if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; }
        }
        saveWarn(botId, warns);
        return reply(`✅ Cleared ${cleared} warn(s) in this group.`);
      }

      if (action === "status") {
        const setting = db[chat] || {};
        const enabled = setting.enabled === true;
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTIGROUPSTATUS*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${enabled ? "✅ ON" : "❌ OFF"}\n┃ ├╼⟡ Mode: ${(setting.mode || "not selected").toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Admin: ${isSenderAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Owner: ${isOwner ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .antigroupstatus on delete\n┃ ├╼⟡ .antigroupstatus on warn\n┃ ├╼⟡ .antigroupstatus on kick\n┃ ├╼⟡ .antigroupstatus off\n┃ ├╼⟡ .antigroupstatus reset\n┗━━━━━━━━━━━━━━━━━❍`);
      }

      return reply("❌ Use: .antigroupstatus on delete / warn / kick, off, status, reset");
    } catch (error) {
      console.error("[ANTIGROUPSTATUS COMMAND]", error);
      return reply("❌ Antigroupstatus command failed.");
    }
  }
};
