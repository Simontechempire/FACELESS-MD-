const fs = require("fs");
const path = require("path");

const DIR = "./database";
// UPGRADE: More link types + separated so we can allowlist
const LINK_REGEX = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|discord\.gg\/|instagram\.com\/|facebook\.com\/|youtube\.com\/|youtu\.be\/|tiktok\.com\/)/i;

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join(DIR, `antilink_${botId}.json`);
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
  return path.join(DIR, `antilink_warn_${botId}.json`);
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

async function getAdmins(sock, chat) {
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
    return { admins, botAdmin };
  } catch { return { admins: new Set(), botAdmin: false }; }
}

// UPGRADE: Check allowlist - if link contains allowed word, skip
function isAllowed(text, allowlist = []) {
  if (!allowlist.length) return false;
  const t = text.toLowerCase();
  return allowlist.some(w => t.includes(String(w).toLowerCase()));
}

// ===== REAL ENFORCEMENT =====
async function onMessage({ sock, m, from, sender, text, number, isOwner, config }) {
  try {
    if (!from.endsWith("@g.us")) return false;
    if (!text || !LINK_REGEX.test(text)) return false;
    if (m.key.fromMe) return false;

    const botId = digits(number);
    const me = digits(sender);
    const db = load(botId);
    const setting = db[from];
    if (!setting || !setting.enabled) return false;

    // FIX: Admin check - digits on both sides
    const { admins, botAdmin } = await getAdmins(sock, from);
    if (admins.has(me)) return false;
    if (isOwner) return false;
    if (config.mainOwner.includes(me)) return false;

    // UPGRADE: Allowlist check
    if (isAllowed(text, setting.allowlist || [])) return false;

    // Allow this group's own invite link
    try {
      const code = await sock.groupInviteCode(from);
      if (code && text.includes(code)) return false;
    } catch {}

    const mode = setting.mode || "delete";

    // FIX: Don't spam "make me admin" every link - only warn once per 5 min
    if (!botAdmin) {
      const warnFile = path.join(DIR, `antilink_nobotadmin_${botId}.json`);
      let last = 0;
      try { last = JSON.parse(fs.readFileSync(warnFile, "utf8")).last || 0; } catch {}
      if (Date.now() - last > 5 * 60 * 1000) {
        fs.mkdirSync(DIR, { recursive: true });
        fs.writeFileSync(warnFile, JSON.stringify({ last: Date.now() }));
        await sock.sendMessage(from, { text: "⚠️ Antilink is ON but I am not admin, so I cannot delete links. Make me admin." });
      }
      return true;
    }

    // 1. DELETE - real delete
    try { await sock.sendMessage(from, { delete: m.key }); } catch (e) { console.log("[ANTILINK] Delete failed:", e.message); }

    // 2. DELETE MODE
    if (mode === "delete") {
      await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed in this group. Message deleted.`, mentions: [me + "@s.whatsapp.net"] });
      return true;
    }

    // 3. WARN MODE - 3 warns = kick, warns in separate file so OFF doesn't reset
    if (mode === "warn") {
      const warns = loadWarn(botId);
      const key = `${from}_${me}`;
      warns[key] = (warns[key] || 0) + 1;
      const count = warns[key];
      saveWarn(botId, warns);

      if (count >= 3) {
        delete warns[key]; saveWarn(botId, warns);
        await sock.sendMessage(from, { text: `🚫 @${me} Reached 3 link warnings. Removing from group.`, mentions: [me + "@s.whatsapp.net"] });
        try { await sock.groupParticipantsUpdate(from, [me + "@s.whatsapp.net"], "remove"); } catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }); }
      } else {
        await sock.sendMessage(from, { text: `⚠️ @${me} Links are not allowed. Warning ${count}/3.`, mentions: [me + "@s.whatsapp.net"] });
      }
      return true;
    }

    // 4. KICK MODE
    if (mode === "kick") {
      await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed. You have been removed.`, mentions: [me + "@s.whatsapp.net"] });
      try { await sock.groupParticipantsUpdate(from, [me + "@s.whatsapp.net"], "remove"); } catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }); }
      return true;
    }
    return true;
  } catch (e) {
    console.log("[ANTILINK ERROR]", e.message);
    return false;
  }
}

module.exports = {
  name: "antilink",
  aliases: ["al", "antilinks"],
  desc: "Anti link - delete / warn / kick + allowlist",
  category: "Group",
  ownerOnly: false,
  onMessage,

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // FIX: Admin check
    const { admins, botAdmin } = await getAdmins(sock, chat);
    const me = digits(sender);
    const authorised = admins.has(me) || isOwner || config.mainOwner.includes(me);
    if (!authorised) return reply("⛔ Only group admins and bot owners can configure this.");

    const botId = digits(number);
    const db = load(botId);
    if (!db[chat]) db[chat] = { enabled: false, mode: "delete", allowlist: [] };
    if (!Array.isArray(db[chat].allowlist)) db[chat].allowlist = [];

    const action = (args[0] || "status").toLowerCase();
    const mode = (args[1] || "").toLowerCase();

    // ===== ON =====
    if (action === "on") {
      if (!["delete", "warn", "kick"].includes(mode)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTILINK*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Choose a mode:
┃ ├╼⟡ .antilink on delete
┃ ├╼⟡ .antilink on warn
┃ ├╼⟡ .antilink on kick
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}
┗━━━━━━━━━━━━━━━━━❍`);
      }
      db[chat].enabled = true;
      db[chat].mode = mode;
      save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTILINK ON*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Mode: ${mode.toUpperCase()}
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}
┃ ├╼⟡ Admins exempt ✅
┃ ├╼⟡ Own group link allowed ✅
┗━━━━━━━━━━━━━━━━━❍`);
    }

    // ===== OFF =====
    if (action === "off") {
      db[chat].enabled = false;
      save(botId, db);
      return reply("❌ Antilink disabled. Warns kept.");
    }

    // ===== ALLOWLIST =====
    if (action === "allow") {
      const word = (args[1] || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
      if (!word) return reply("❌ Usage: .antilink allow youtube.com");
      if (db[chat].allowlist.includes(word)) return reply(`⚠️ ${word} already allowed.`);
      db[chat].allowlist.push(word); save(botId, db);
      return reply(`✅ Allowed: ${word}\nLinks with ${word} will NOT be deleted.`);
    }
    if (action === "unallow" || action === "disallow" || action === "removeallow") {
      const word = (args[1] || "").toLowerCase();
      db[chat].allowlist = db[chat].allowlist.filter(w => w !== word); save(botId, db);
      return reply(`❌ Removed from allowlist: ${word}`);
    }
    if (action === "allowlist" || action === "listallow") {
      const list = db[chat].allowlist;
      if (!list.length) return reply("📋 Allowlist is empty.\nUse: .antilink allow youtube.com");
      return reply(`📋 *ALLOWLIST*\n\n${list.map((w, i) => `${i + 1}. ${w}`).join("\n")}`);
    }

    // ===== RESET WARNS =====
    if (action === "reset" || action === "resetwarn") {
      const warns = loadWarn(botId);
      let cleared = 0;
      for (const k of Object.keys(warns)) {
        if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; }
      }
      saveWarn(botId, warns);
      return reply(`✅ Cleared ${cleared} warn(s).`);
    }

    // ===== STATUS =====
    if (action === "status") {
      const s = db[chat] || {};
      return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🛡️ *ANTILINK*
┃
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ Status: ${s.enabled ? "✅ ON" : "❌ OFF"}
┃ ├╼⟡ Mode: ${(s.mode || "not selected").toUpperCase()}
┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ You Admin: ${admins.has(me) ? "YES ✅" : "NO ❌"}
┃ ├╼⟡ Allowlist: ${(s.allowlist || []).length ? s.allowlist.join(", ") : "none"}
┗━━━━━━━━━━━━━━━━━❍
┃ ╼⟡ .antilink on delete / warn / kick
┃ ├╼⟡ .antilink off
┃ ├╼⟡ .antilink allow youtube.com
┃ ├╼⟡ .antilink allowlist
┃ ├╼⟡ .antilink reset
┗━━━━━━━━━━━━━━━━━❍`);
    }

    return reply("❌ Use: .antilink on delete / warn / kick, off, status, allow, allowlist, reset");
  }
};
