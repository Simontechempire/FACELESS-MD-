const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(value) {
  return String(value || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join(DIR, `antigroupstatus_${botId}.json`);
}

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

function getWarnFile(botId) {
  return path.join(DIR, `ags_warn_${botId}.json`);
}
function loadWarn(botId) {
  try {
    if (!fs.existsSync(getWarnFile(botId))) return {};
    return JSON.parse(fs.readFileSync(getWarnFile(botId), "utf8"));
  } catch { return {}; }
}
function saveWarn(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getWarnFile(botId), JSON.stringify(data, null, 2));
}

// FIX: Correct admin check - handles LID, :, and superadmin
async function getGroupAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    for (const p of metadata.participants) {
      const id = digits(p.id);
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(id);
      if (id === botId && (p.admin === "admin" || p.admin === "superadmin")) botAdmin = true;
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

// Is this a group status / group link? - status forwarded, group invite, channel link
function isGroupStatusMessage(text, m) {
  if (!text) return false;
  const t = text.toLowerCase();
  // WhatsApp group invite
  if (t.includes("chat.whatsapp.com/")) return true;
  // Forwarded from status
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.isForwarded && ctx?.forwardingScore > 0 && t.includes("status")) return true;
  // Status mention / view once status share
  if (m.message?.viewOnceMessageV2) return false;
  return false;
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard", "antigcstatus"],
  desc: "Anti group status guard - delete / warn / kick",
  category: "Group",
  ownerOnly: false,

  // ===== ENFORCEMENT - this was missing, so ON did nothing =====
  onMessage: async ({ sock, m, from, sender, text, number, isOwner }) => {
    try {
      if (!from.endsWith("@g.us")) return;
      if (!text && !m.message?.extendedTextMessage?.text) return;
      if (m.key.fromMe) return;

      const botId = digits(number);
      const db = load(botId);
      const setting = db[from];
      if (!setting?.enabled) return;

      // Admins / Owner are exempt
      const { admins } = await getGroupAdmins(sock, from);
      if (admins.has(digits(sender)) || isOwner) return;

      if (!isGroupStatusMessage(text, m)) return;

      // Try delete first - needs bot admin
      const { botAdmin } = await getGroupAdmins(sock, from);
      if (botAdmin) {
        try { await sock.sendMessage(from, { delete: m.key }); } catch {}
      }

      const mode = setting.mode || "delete";

      if (mode === "delete") return;

      if (mode === "warn" || mode === "kick") {
        const warns = loadWarn(botId);
        const key = `${from}_${digits(sender)}`;
        warns[key] = (warns[key] || 0) + 1;
        saveWarn(botId, warns);

        if (mode === "warn") {
          await sock.sendMessage(from, {
            text: `⚠️ @${digits(sender)} Group status / group link is not allowed here. Warn ${warns[key]}/3`,
            mentions: [digits(sender) + "@s.whatsapp.net"]
          }, { quoted: m });
          if (warns[key] >= 3 && botAdmin) {
            try { await sock.groupParticipantsUpdate(from, [digits(sender) + "@s.whatsapp.net"], "remove"); } catch {}
            delete warns[key]; saveWarn(botId, warns);
          }
          return;
        }

        if (mode === "kick") {
          if (botAdmin) {
            try { await sock.groupParticipantsUpdate(from, [digits(sender) + "@s.whatsapp.net"], "remove"); } catch {}
          }
          await sock.sendMessage(from, {
            text: `🚫 @${digits(sender)} kicked for posting group status / group link.`,
            mentions: [digits(sender) + "@s.whatsapp.net"]
          });
          return;
        }
      }
    } catch (e) { console.log("[AGS onMessage]", e.message); }
  },

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    try {
      const chat = from;
      const isGroup = chat.endsWith("@g.us");
      if (!isGroup) return reply("❌ This command works inside groups only.");

      // FIX: Correct admin check
      const { admins, botAdmin } = await getGroupAdmins(sock, chat);
      const isSenderAdmin = admins.has(digits(sender));
      const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(digits(sender));

      if (!authorised) {
        return reply("⛔ Only group admins and bot owners can configure this.");
      }

      const botId = digits(number);
      if (!botId) return reply("❌ Bot identity unavailable.");

      const db = load(botId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      // ===== ON =====
      if (action === "on") {
        if (!["delete", "warn", "kick"].includes(mode)) {
          return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTIGROUPSTATUS*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Choose a mode:
┃ ├╼⟡ .antigroupstatus on delete
┃ ├╼⟡ .antigroupstatus on warn
┃ ├╼⟡ .antigroupstatus on kick
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}
┗━━━━━━━━━━━━━━━━━❍`);
        }
        db[chat] = { enabled: true, mode, setBy: digits(sender), setAt: Date.now() };
        save(botId, db);
        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTIGROUPSTATUS ON*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Mode: ${mode.toUpperCase()}
┃ ├╼⟡ Group: ${chat}
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin!"}
┃ ├╼⟡ Admins are exempt
┃ ├╼⟡ Set by: @${digits(sender)}
┗━━━━━━━━━━━━━━━━━❍`);
      }

      // ===== OFF =====
      if (action === "off") {
        db[chat] = { enabled: false, mode: db[chat]?.mode || "delete" };
        save(botId, db);
        return reply("❌ Antigroupstatus disabled.");
      }

      // ===== RESET WARNS =====
      if (action === "reset" || action === "resetwarn") {
        const warns = loadWarn(botId);
        let cleared = 0;
        for (const k of Object.keys(warns)) {
          if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; }
        }
        saveWarn(botId, warns);
        return reply(`✅ Cleared ${cleared} warn(s) in this group.`);
      }

      // ===== STATUS =====
      if (action === "status") {
        const setting = db[chat] || {};
        const enabled = setting.enabled === true;
        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTIGROUPSTATUS*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Status: ${enabled ? "✅ ON" : "❌ OFF"}
┃ ├╼⟡ Mode: ${(setting.mode || "not selected").toUpperCase()}
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ You Admin: ${isSenderAdmin ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ You Owner: ${isOwner ? "YES ✅" : "NO ❌"}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ .antigroupstatus on delete
┃ ├╼⟡ .antigroupstatus on warn
┃ ├╼⟡ .antigroupstatus on kick
┃ ├╼⟡ .antigroupstatus off
┃ ├╼⟡ .antigroupstatus reset
┗━━━━━━━━━━━━━━━━━❍`);
      }

      return reply("❌ Use: .antigroupstatus on delete / warn / kick, off, status, reset");
    } catch (error) {
      console.error("[ANTIGROUPSTATUS COMMAND]", error);
      return reply("❌ Antigroupstatus command failed.");
    }
  }
};
