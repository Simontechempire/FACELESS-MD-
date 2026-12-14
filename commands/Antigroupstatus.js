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
  } catch {
    return {};
  }
}

function save(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard", "antigcstatus"],
  desc: "Anti group status guard - delete mode",
  category: "Group",
  ownerOnly: false, // Group admins can also use it, checked inside

  execute: async ({ sock, m, args, from, sender, number, isOwner, config, reply }) => {
    try {
      // FIX: Our loader sends `from` not `m.chat`, and `number` = bot session number
      const chat = from;
      const isGroup = chat.endsWith("@g.us");

      if (!isGroup) {
        return reply("❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ᴡᴏʀᴋs ɪɴsɪᴅᴇ ɢʀᴏᴜᴘs ᴏɴʟʏ.");
      }

      // FIX: Check if sender is group admin - fetch group metadata
      let isSenderAdmin = false;
      try {
        const metadata = await sock.groupMetadata(chat);
        const participant = metadata.participants.find(p => digits(p.id) === sender);
        isSenderAdmin = participant && (participant.admin === "admin" || participant.admin === "superadmin");
      } catch {}

      const authorised = isSenderAdmin || isOwner || config.mainOwner.includes(sender);

      if (!authorised) {
        return reply("⛔ ᴏɴʟʏ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴs ᴀɴᴅ ʙᴏᴛ ᴏᴡɴᴇʀs ᴄᴀɴ ᴄᴏɴғɪɢᴜʀᴇ ᴛʜɪs.");
      }

      // FIX: botId = session number (owner of this session), not m.botNumber
      const botId = digits(number);

      if (!botId) {
        return reply("❌ ʙᴏᴛ ɪᴅᴇɴᴛɪᴛʏ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ.");
      }

      const db = load(botId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      if (action === "on") {
        if (!mode) {
          return reply(
            "❌ ᴄʜᴏᴏsᴇ ᴀ ᴍᴏᴅᴇ.\n\n" +
            ".antigroupstatus on delete\n\n" +
            "ᴡᴀʀɴ ᴀɴᴅ ᴋɪᴄᴋ ᴀʀᴇ ɴᴏᴛ ʀᴇᴀᴅʏ ʏᴇᴛ."
          );
        }

        if (mode !== "delete") {
          return reply("❌ ᴏɴʟʏ ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ɪs ʙᴇɪɴɢ ᴛᴇsᴛᴇᴅ.");
        }

        db[chat] = {
          enabled: true,
          mode: "delete"
        };

        save(botId, db);

        return reply("🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ᴇɴᴀʙʟᴇᴅ.");
      }

      if (action === "off") {
        db[chat] = {
          enabled: false,
          mode: db[chat]?.mode || "delete"
        };

        save(botId, db);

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
      return reply("❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴄᴏᴍᴍᴀɴᴅ ғᴀɪʟᴇᴅ.");
    }
  }
};
