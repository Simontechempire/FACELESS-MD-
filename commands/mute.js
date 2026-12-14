const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join(DIR, `mute_${botId}.json`);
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

function parseDuration(str) {
  if (!str) return null;
  const m = String(str).toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!m) return null;
  const n = parseInt(m[1]);
  const unit = m[2];
  if (unit === "s") return n * 1000;
  if (unit === "m") return n * 60 * 1000;
  if (unit === "h") return n * 60 * 60 * 1000;
  if (unit === "d") return n * 24 * 60 * 60 * 1000;
  return null;
}

// ===== REAL ENFORCEMENT - RUNS ON EVERY GROUP MESSAGE =====
async function onMessage({ sock, m, from, sender, text, number, isOwner, config }) {
  try {
    if (!from.endsWith("@g.us")) return false;
    if (m.key.fromMe) return false;
    // Do not block commands - let .unmute still work
    if (text && text.startsWith(config.prefix)) return false;

    const botId = digits(number);
    const db = load(botId);
    const setting = db[from];
    if (!setting || !setting.enabled) return false;

    // Auto-expire
    if (setting.until && Date.now() > setting.until) {
      setting.enabled = false;
      setting.until = null;
      save(botId, db);
      return false;
    }

    // Allow admins and owners to talk while muted
    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(from);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    if (isSenderAdmin) return false;
    if (isOwner) return false;
    if (config.mainOwner.includes(sender)) return false;

    // DELETE the message - real delete
    try {
      await sock.sendMessage(from, { delete: m.key });
    } catch (e) {
      console.log("[MUTE] Delete failed - bot not admin:", e.message);
      return false;
    }
    return true;
  } catch (e) {
    console.log("[MUTE ERROR]", e.message);
    return false;
  }
}

module.exports = {
  name: "mute",
  aliases: ["mutegroup", "groupmute"],
  desc: "Mute group - delete all non-admin messages",
  category: "Group",
  ownerOnly: false,

  onMessage,

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    let isSenderAdmin = false;
    try {
      const metadata = await sock.groupMetadata(chat);
      const p = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(p && (p.admin === "admin" || p.admin === "superadmin"));
    } catch {}

    const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(sender);
    if (!authorised) {
      return reply("⛔ Only group admins and bot owners can configure this.");
    }

    const botId = digits(number);
    const db = load(botId);
    const action = (args[0] || "on").toLowerCase();

    // .mute on / .mute on 10m / .mute on 1h
    if (action === "on") {
      const durationStr = args[1] || "";
      const ms = parseDuration(durationStr);
      if (durationStr && !ms) {
        return reply("❌ Invalid time. Use: .mute on 10m, .mute on 1h, .mute on 1d, or .mute on");
      }
      const until = ms ? Date.now() + ms : null;
      db[chat] = { enabled: true, until, mutedBy: sender, mutedAt: Date.now() };
      save(botId, db);
      return reply(`🔇 Group muted.\n\nStatus: ✅ MUTED\n${until ? `Auto unmute: ${durationStr} (at ${new Date(until).toLocaleString()})` : "Auto unmute: Never - use .unmute"}\n\nOnly admins can talk now. All other messages will be deleted.`);
    }

    // .mute off
    if (action === "off") {
      db[chat] = { enabled: false, until: null };
      save(botId, db);
      return reply("🔊 Group unmuted.\n\nStatus: ❌ UNMUTED\nEveryone can talk now.");
    }

    // .mute status
    if (action === "status") {
      const s = db[chat] || {};
      let extra = "";
      if (s.enabled && s.until) {
        const left = s.until - Date.now();
        if (left <= 0) extra = "\nExpired: Will auto-unmute on next message";
        else extra = `\nAuto unmute in: ${Math.ceil(left / 60000)} minutes`;
      }
      return reply(`🔇 MUTE\n\nStatus: ${s.enabled ? "✅ MUTED" : "❌ UNMUTED"}${extra}\n\n.mute on\n.mute on 10m\n.mute on 1h\n.mute off\n.mute status\n.unmute`);
    }

    return reply("❌ Use: .mute on, .mute on 10m, .mute off, .mute status");
  }
};
