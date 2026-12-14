const fs = require("fs");
const path = require("path");

const DIR = "./database";
const LINK_REGEX = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|discord\.gg\/|youtube\.com\/|youtu\.be\/)/i;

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

// ===== REAL ENFORCEMENT - RUNS ON EVERY GROUP MESSAGE =====
async function onMessage({ sock, m, from, sender, text, number, isOwner, config }) {
  try {
    if (!from.endsWith("@g.us")) return false;
    if (!text || !LINK_REGEX.test(text)) return false;
    if (m.key.fromMe) return false;

    const botId = digits(number);
    const db = load(botId);
    const setting = db[from];
    if (!setting || !setting.enabled) return false;

    const mode = setting.mode || "delete";

    let isSenderAdmin = false;
    let isBotAdmin = false;
    try {
      const metadata = await sock.groupMetadata(from);
      const senderP = metadata.participants.find(x => digits(x.id) === sender);
      isSenderAdmin = !!(senderP && (senderP.admin === "admin" || senderP.admin === "superadmin"));

      const botJid = digits(sock.user?.id);
      const botP = metadata.participants.find(x => digits(x.id) === botJid);
      isBotAdmin = !!(botP && (botP.admin === "admin" || botP.admin === "superadmin"));
    } catch {}

    if (isSenderAdmin) return false;
    if (isOwner) return false;
    if (config.mainOwner.includes(sender)) return false;

    // Allow this group's own invite link
    try {
      const code = await sock.groupInviteCode(from);
      if (code && text.includes(code)) return false;
    } catch {}

    // 1. DELETE - real delete
    try {
      await sock.sendMessage(from, { delete: m.key });
    } catch (e) {
      if (!isBotAdmin) {
        await sock.sendMessage(from, { text: "⚠️ Antilink is ON but I am not admin, so I cannot delete links. Make me admin." });
        return true;
      }
      console.log("[ANTILINK] Delete failed:", e.message);
    }

    // 2. DELETE MODE
    if (mode === "delete") {
      await sock.sendMessage(from, { text: `🚫 @${sender} Links are not allowed in this group. Message deleted.`, mentions: [sender + "@s.whatsapp.net"] });
      return true;
    }

    // 3. WARN MODE - 3 warns = kick
    if (mode === "warn") {
      if (!db[from].warns) db[from].warns = {};
      db[from].warns[sender] = (db[from].warns[sender] || 0) + 1;
      const count = db[from].warns[sender];
      save(botId, db);

      if (count >= 3) {
        db[from].warns[sender] = 0;
        save(botId, db);
        await sock.sendMessage(from, { text: `🚫 @${sender} Reached 3 link warnings. Removing from group.`, mentions: [sender + "@s.whatsapp.net"] });
        try {
          await sock.groupParticipantsUpdate(from, [sender + "@s.whatsapp.net"], "remove");
        } catch {
          await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." });
        }
      } else {
        await sock.sendMessage(from, { text: `⚠️ @${sender} Links are not allowed. Warning ${count}/3.`, mentions: [sender + "@s.whatsapp.net"] });
      }
      return true;
    }

    // 4. KICK MODE
    if (mode === "kick") {
      await sock.sendMessage(from, { text: `🚫 @${sender} Links are not allowed. You have been removed.`, mentions: [sender + "@s.whatsapp.net"] });
      try {
        await sock.groupParticipantsUpdate(from, [sender + "@s.whatsapp.net"], "remove");
      } catch {
        await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." });
      }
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
  desc: "Anti link - delete / warn / kick",
  category: "Group",
  ownerOnly: false,

  // This is what makes it run on every message, not just .antilink command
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
    const action = (args[0] || "status").toLowerCase();
    const mode = (args[1] || "").toLowerCase();

    if (action === "on") {
      if (!["delete", "warn", "kick"].includes(mode)) {
        return reply("❌ Choose a mode.\n\n.antilink on delete\n.antilink on warn\n.antilink on kick");
      }
      db[chat] = { enabled: true, mode, warns: db[chat]?.warns || {} };
      save(botId, db);
      return reply(`🛡️ Antilink enabled.\n\nMode: ${mode.toUpperCase()}\n\nDELETE = Delete link message\nWARN = Delete + Warn user (3 warns = kick)\nKICK = Delete + Kick user immediately`);
    }

    if (action === "off") {
      db[chat] = { enabled: false, mode: db[chat]?.mode || "delete", warns: db[chat]?.warns || {} };
      save(botId, db);
      return reply("❌ Antilink disabled.");
    }

    if (action === "status") {
      const s = db[chat] || {};
      return reply(`🛡️ ANTILINK\n\nStatus: ${s.enabled ? "✅ ON" : "❌ OFF"}\nMode: ${(s.mode || "not selected").toUpperCase()}\n\n.antilink on delete\n.antilink on warn\n.antilink on kick\n.antilink off\n.antilink status`);
    }

    return reply("❌ Use: .antilink on delete, .antilink on warn, .antilink on kick, .antilink off, .antilink status");
  }
};
