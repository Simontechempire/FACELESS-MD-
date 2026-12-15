const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(value) {
  return String(value || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join(DIR, `antigroupstatus_${digits(botId)}.json`);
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

async function isAdmin(sock, groupJid, senderJid) {
  try {
    const meta = await sock.groupMetadata(groupJid);
    const p = meta.participants.find(x => digits(x.id) === digits(senderJid));
    return p && (p.admin === "admin" || p.admin === "superadmin");
  } catch { return false; }
}

// ✅ THIS IS THE DELETE ENGINE - loads on every message via sessionManager
function isStatusMention(m) {
  if (!m || !m.message) return false;
  const msg = m.message;
  // WhatsApp sends status-mention as these types
  if (msg.groupStatusMentionMessage) return true;
  if (msg.statusMentionMessage) return true;
  if (msg.groupMentionedMessage) return true;
  // Fallback: protocol / view-once wrapper
  if (msg.viewOnceMessageV2?.message?.groupStatusMentionMessage) return true;
  if (msg.viewOnceMessage?.message?.groupStatusMentionMessage) return true;
  if (msg.ephemeralMessage?.message?.groupStatusMentionMessage) return true;
  return false;
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard"],
  description: "Delete status mentions in group",

  attachEngine: () => {},

  // ✅ LOADS HERE - called for EVERY message by sessionManager
  onMessage: async ({ sock, m, from, sender, number, botId, config }) => {
    try {
      if (!from || !String(from).endsWith("@g.us")) return;
      if (!isStatusMention(m)) return;

      const myBotId = digits(botId || number || config?.botId || sock?.sessionBotId);
      if (!myBotId) return;

      const db = load(myBotId);
      const setting = db[from];
      if (!setting?.enabled) return;
      if (setting.mode !== "delete") return;

      // Don't delete own / bot messages
      if (m.key?.fromMe) return;

      // Delete the status-mention message
      await sock.sendMessage(from, { delete: m.key });
      console.log(`[ANTIGROUPSTATUS] Deleted status mention in ${from} from ${sender}`);
    } catch (e) {
      console.log("[ANTIGROUPSTATUS DELETE]", e.message);
    }
  },

  execute: async ({ sock, m, from, sender, senderJid, args, number, botId, isOwner, isSessionOwner, config, reply }) => {
    try {
      const chat = from || m.key?.remoteJid;
      const isGroup = String(chat || "").endsWith("@g.us");
      if (!isGroup) return reply("❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ᴡᴏʀᴋs ɪɴsɪᴅᴇ ɢʀᴏᴜᴘs ᴏɴʟʏ.");

      const myBotId = digits(botId || number || config?.botId || sock?.sessionBotId);
      if (!myBotId) return reply("❌ ʙᴏᴛ ɪᴅᴇɴᴛɪᴛʏ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ.");

      const admin = await isAdmin(sock, chat, senderJid || sender);
      const authorised = admin || isOwner || isSessionOwner;
      if (!authorised) return reply("⛔ ᴏɴʟʏ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴs ᴀɴᴅ ʙᴏᴛ ᴏᴡɴᴇʀs ᴄᴀɴ ᴄᴏɴғɪɢᴜʀᴇ ᴛʜɪs.");

      const db = load(myBotId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      if (action === "on") {
        if (!mode) return reply("❌ ᴄʜᴏᴏsᴇ ᴀ ᴍᴏᴅᴇ.\n\n.antigroupstatus on delete\n\nᴡᴀʀɴ ᴀɴᴅ ᴋɪᴄᴋ ᴀʀᴇ ɴᴏᴛ ʀᴇᴀᴅʏ ʏᴇᴛ.");
        if (mode !== "delete") return reply("❌ ᴏɴʟʏ ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ɪs ʙᴇɪɴɢ ᴛᴇsᴛᴇᴅ.");
        db[chat] = { enabled: true, mode: "delete" };
        save(myBotId, db);
        return reply("🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ᴇɴᴀʙʟᴇᴅ.");
      }

      if (action === "off") {
        db[chat] = { enabled: false, mode: db[chat]?.mode || "delete" };
        save(myBotId, db);
        return reply("❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅɪsᴀʙʟᴇᴅ.");
      }

      if (action === "status") {
        const setting = db[chat] || {};
        const enabled = setting.enabled === true;
        return reply(
          "🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs\n\n" +
          `sᴛᴀᴛᴜs: ${enabled ? "✅ ᴏɴ" : "❌ ᴏғғ"}\n` +
          `ᴍᴏᴅᴇ: ${setting.mode || "ɴᴏᴛ sᴇʟᴇᴄᴛᴇᴅ"}\n\n` +
          ".antigroupstatus on delete\n" +
          ".antigroupstatus off\n" +
          ".antigroupstatus status"
        );
      }

      return reply("❌ ᴜsᴇ: .antigroupstatus on delete, off, or status");
    } catch (error) {
      console.error("[ANTIGROUPSTATUS COMMAND]", error);
      try { return reply("❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴄᴏᴍᴍᴀɴᴅ ғᴀɪʟᴇᴅ."); } catch {}
    }
  }
};
