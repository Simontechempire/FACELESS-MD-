const fs = require("fs");
const path = require("path");

const DIR = "./database";
const LINK_REGEX = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|discord\.gg\/|instagram\.com\/|facebook\.com\/|youtube\.com\/|youtu\.be\/|tiktok\.com\/)/i;

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

function getFile(botId) { return path.join(DIR, `antilink_${botId}.json`); }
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
function getWarnFile(botId) { return path.join(DIR, `antilink_warn_${botId}.json`); }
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

// Returns real participant objects, not just digits
async function getGroupInfo(sock, chat) {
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
    return { metadata, admins, botAdmin };
  } catch { return { metadata: null, admins: new Set(), botAdmin: false }; }
}

function isAllowed(text, allowlist = []) {
  if (!allowlist.length) return false;
  const t = text.toLowerCase();
  return allowlist.some(w => t.includes(String(w).toLowerCase()));
}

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

    const { metadata, admins, botAdmin } = await getGroupInfo(sock, from);
    if (admins.has(me)) return false;
    if (isOwner) return false;
    if (normList(config?.mainOwner).includes(me)) return false;
    if (isAllowed(text, setting.allowlist || [])) return false;

    try {
      const code = await sock.groupInviteCode(from);
      if (code && text.includes(code)) return false;
    } catch {}

    // FIX: Get REAL JID / LID of offender
    const offenderP = metadata?.participants?.find(x => digits(x.id) === me);
    const offenderJid = offenderP?.id || m.key.participant || (me + "@s.whatsapp.net");
    const mode = setting.mode || "delete";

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

    // FIX: REAL DELETE - Baileys needs full delete object
    try {
      await sock.sendMessage(from, {
        delete: {
          remoteJid: from,
          fromMe: false,
          id: m.key.id,
          participant: offenderJid
        }
      });
    } catch (e) { console.log("[ANTILINK] Delete failed:", e.message); }

    if (mode === "delete") {
      await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed in this group. Message deleted.`, mentions: [offenderJid] });
      return true;
    }

    if (mode === "warn") {
      const warns = loadWarn(botId);
      const key = `${from}_${me}`;
      warns[key] = (warns[key] || 0) + 1;
      const count = warns[key];
      saveWarn(botId, warns);

      if (count >= 3) {
        delete warns[key]; saveWarn(botId, warns);
        await sock.sendMessage(from, { text: `🚫 @${me} Reached 3 link warnings. Removing from group.`, mentions: [offenderJid] });
        try { await sock.groupParticipantsUpdate(from, [offenderJid], "remove"); }
        catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }); }
      } else {
        await sock.sendMessage(from, { text: `⚠️ @${me} Links are not allowed. Warning ${count}/3.`, mentions: [offenderJid] });
      }
      return true;
    }

    if (mode === "kick") {
      await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed. You have been removed.`, mentions: [offenderJid] });
      try { await sock.groupParticipantsUpdate(from, [offenderJid], "remove"); }
      catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }); }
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

    const { admins, botAdmin } = await getGroupInfo(sock, chat);
    const me = digits(sender);
    const authorised = admins.has(me) || isOwner || normList(config?.mainOwner).includes(me);
    if (!authorised) return reply("⛔ Only group admins and bot owners can configure this.");

    const botId = digits(number);
    const db = load(botId);
    if (!db[chat]) db[chat] = { enabled: false, mode: "delete", allowlist: [] };
    if (!Array.isArray(db[chat].allowlist)) db[chat].allowlist = [];

    const action = (args[0] || "status").toLowerCase();
    const mode = (args[1] || "").toLowerCase();

    if (action === "on") {
      if (!["delete", "warn", "kick"].includes(mode)) {
        return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Choose a mode:\n┃ ├╼⟡ .antilink on delete\n┃ ├╼⟡ .antilink on warn\n┃ ├╼⟡ .antilink on kick\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍`);
      }
      db[chat].enabled = true; db[chat].mode = mode; save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK ON*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Mode: ${mode.toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}\n┃ ├╼⟡ Admins exempt ✅\n┃ ├╼⟡ Own group link allowed ✅\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    if (action === "off") {
      db[chat].enabled = false; save(botId, db);
      return reply("❌ Antilink disabled. Warns kept.");
    }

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

    if (action === "reset" || action === "resetwarn") {
      const warns = loadWarn(botId);
      let cleared = 0;
      for (const k of Object.keys(warns)) {
        if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; }
      }
      saveWarn(botId, warns);
      return reply(`✅ Cleared ${cleared} warn(s).`);
    }

    if (action === "status") {
      const s = db[chat] || {};
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${s.enabled ? "✅ ON" : "❌ OFF"}\n┃ ├╼⟡ Mode: ${(s.mode || "not selected").toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Admin: ${admins.has(me) ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ Allowlist: ${(s.allowlist || []).length ? s.allowlist.join(", ") : "none"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .antilink on delete / warn / kick\n┃ ├╼⟡ .antilink off\n┃ ├╼⟡ .antilink allow youtube.com\n┃ ├╼⟡ .antilink allowlist\n┃ ├╼⟡ .antilink reset\n┗━━━━━━━━━━━━━━━━━❍`);
    }

    return reply("❌ Use: .antilink on delete / warn / kick, off, status, allow, allowlist, reset");
  }
};
