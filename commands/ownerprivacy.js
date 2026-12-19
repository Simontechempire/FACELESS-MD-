
// ============================================
// FACELESS TECH - OWNER MANAGEMENT SYSTEM
// File: Commands/owner.js
// Real Baileys privacy and profile operations
// ============================================

const fs = require("fs");
const path = require("path");

const DB_DIR = path.join(process.cwd(), "database");
const DB_FILE = path.join(DB_DIR, "owner.json");

const DEFAULTS = {
  ownerName: "Faceless",
  ownerNumber: "",
  about: "Powered By Faceless Tech"
};

function loadDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.mkdirSync(DB_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULTS, null, 2));
    }

    return {
      ...DEFAULTS,
      ...JSON.parse(fs.readFileSync(DB_FILE, "utf8"))
    };
  } catch (error) {
    console.error("[OWNER] Database error:", error);
    return { ...DEFAULTS };
  }
}

function saveDB(data) {
  fs.mkdirSync(DB_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function getJid(number) {
  const clean = String(number || "").replace(/\D/g, "");
  if (clean.length < 7) return null;
  return `${clean}@s.whatsapp.net`;
}

function normalizePrivacy(value) {
  const aliases = {
    all: "all",
    everyone: "all",
    contacts: "contacts",
    contact: "contacts",
    nobody: "none",
    none: "none",
    blacklist: "contact_blacklist",
    contact_blacklist: "contact_blacklist",
    whitelist: "contact_whitelist",
    contact_whitelist: "contact_whitelist"
  };

  return aliases[String(value || "").toLowerCase()];
}

async function callMethod(sock, method, value, reply) {
  if (typeof sock[method] !== "function") {
    return reply(`❌ Your installed Baileys version does not support ${method}().`);
  }

  try {
    await sock[method](value);
    return reply(`✅ Successfully updated ${method.replace("update", "")}.`);
  } catch (error) {
    console.error(`[OWNER] ${method}:`, error);
    return reply(`❌ Failed to update setting: ${error.message}`);
  }
}

const HELP = `
╭━━〔 👑 FACELESS OWNER PANEL 〕━━╮
┃
┃ 👤 OWNER INFORMATION
┃ .ownerinfo
┃ .setowner <name>
┃ .setownernumber <number>
┃ .setabout <text>
┃
┃ 🔒 WHATSAPP PRIVACY
┃ .setstatusprivacy <mode>
┃ .setprofileprivacy <mode>
┃ .setlastseen <mode>
┃ .setonline <mode>
┃ .setreadreceipts <mode>
┃ .setgroupprivacy <mode>
┃
┃ ⚙️ PROFILE SETTINGS
┃ .setbotname <name>
┃ .setbotstatus <text>
┃
┃ 🚫 BLOCK MANAGEMENT
┃ .blockuser <number>
┃ .unblockuser <number>
┃ .blocklist
┃
┃ ⏳ MESSAGES
┃ .setdisappearing <off|24h|7d|90d>
┃
┃ 📌 PRIVACY MODES
┃ all
┃ contacts
┃ none
┃ contact_blacklist
┃ contact_whitelist
┃
┃ .ownerhelp
╰━━━━━━━━━━━━━━━━━━━━━━━━━━╯

Powered By Faceless Tech
`;

module.exports = {
  name: "owner",
  aliases: [
    "ownerinfo",
    "ownerhelp",
    "setowner",
    "setownernumber",
    "setstatusprivacy",
    "setprofileprivacy",
    "setlastseen",
    "setonline",
    "setreadreceipts",
    "setgroupprivacy",
    "setabout",
    "setbotname",
    "setbotstatus",
    "blockuser",
    "unblockuser",
    "blocklist",
    "setdisappearing"
  ],
  description: "Owner information and WhatsApp privacy manager",
  category: "Owner",
  ownerOnly: true,

  execute: async (ctx) => {
    const {
      sock,
      from,
      sender,
      args = [],
      reply,
      isOwner
    } = ctx;

    if (!isOwner) {
      return reply("❌ This command is only available to the bot owner.");
    }

    if (!sock) {
      return reply("❌ WhatsApp socket is unavailable.");
    }

    const command = String(ctx.command || ctx.cmd || "owner")
      .toLowerCase()
      .replace(/^\./, "");

    const db = loadDB();
    const input = args.join(" ").trim();
    const mode = String(args[0] || "").toLowerCase();

    // OWNER HELP
    if (["ownerhelp", "help"].includes(command) ||
        (command === "owner" && !input)) {
      return reply(HELP);
    }

    // SHOW OWNER INFORMATION
    if (["owner", "ownerinfo"].includes(command)) {
      const number = db.ownerNumber || "";
      const contact = number
        ? `https://wa.me/${number.replace(/\D/g, "")}`
        : "Not configured";

      return reply(
        `╭━━〔 👑 OWNER INFORMATION 〕━━╮\n` +
        `┃ Name: ${db.ownerName}\n` +
        `┃ Number: ${number || "Not configured"}\n` +
        `┃ Contact: ${contact}\n` +
        `┃ About: ${db.about}\n` +
        `╰━━━━━━━━━━━━━━━━━━━━╯`
      );
    }

    // SET OWNER NAME
    if (command === "setowner") {
      if (!input) return reply("Usage: .setowner Faceless");

      db.ownerName = input;
      saveDB(db);
      return reply(`✅ Owner name saved: ${input}`);
    }

    // SET OWNER NUMBER
    if (command === "setownernumber") {
      const number = input.replace(/\D/g, "");

      if (number.length < 7 || number.length > 15) {
        return reply("Usage: .setownernumber 234XXXXXXXXXX");
      }

      db.ownerNumber = number;
      saveDB(db);
      return reply(`✅ Owner contact number saved: ${number}`);
    }

    // SET ABOUT
    if (command === "setabout") {
      if (!input) return reply("Usage: .setabout Your about text");

      try {
        await sock.updateProfileStatus(input);
        db.about = input;
        saveDB(db);
        return reply("✅ WhatsApp About updated.");
      } catch (error) {
        return reply(`❌ Could not update About: ${error.message}`);
      }
    }

    // PRIVACY COMMANDS
    const privacyCommands = {
      setstatusprivacy: "updateStatusPrivacy",
      setprofileprivacy: "updateProfilePicturePrivacy",
      setlastseen: "updateLastSeenPrivacy",
      setonline: "updateOnlinePrivacy",
      setreadreceipts: "updateReadReceiptsPrivacy",
      setgroupprivacy: "updateGroupsAddPrivacy"
    };

    if (privacyCommands[command]) {
      const privacy = normalizePrivacy(mode);

      if (!privacy) {
        return reply(
          `Usage: .${command} all|contacts|none|contact_blacklist|contact_whitelist`
        );
      }

      return callMethod(
        sock,
        privacyCommands[command],
        privacy,
        reply
      );
    }

    // SET WHATSAPP PROFILE NAME
    if (command === "setbotname") {
      if (!input) return reply("Usage: .setbotname Faceless MD");

      try {
        await sock.updateProfileName(input);
        return reply("✅ WhatsApp profile name updated.");
      } catch (error) {
        return reply(`❌ Could not update profile name: ${error.message}`);
      }
    }

    // SET WHATSAPP PROFILE STATUS
    if (command === "setbotstatus") {
      if (!input) return reply("Usage: .setbotstatus Your status");

      try {
        await sock.updateProfileStatus(input);
        return reply("✅ WhatsApp profile status updated.");
      } catch (error) {
        return reply(`❌ Could not update status: ${error.message}`);
      }
    }

    // BLOCK USER
    if (command === "blockuser") {
      const jid = getJid(args[0]);
      if (!jid) return reply("Usage: .blockuser 234XXXXXXXXXX");

      try {
        await sock.updateBlockStatus(jid, "block");
        return reply(`✅ Blocked ${jid}`);
      } catch (error) {
        return reply(`❌ Block failed: ${error.message}`);
      }
    }

    // UNBLOCK USER
    if (command === "unblockuser") {
      const jid = getJid(args[0]);
      if (!jid) return reply("Usage: .unblockuser 234XXXXXXXXXX");

      try {
        await sock.updateBlockStatus(jid, "unblock");
        return reply(`✅ Unblocked ${jid}`);
      } catch (error) {
        return reply(`❌ Unblock failed: ${error.message}`);
      }
    }

    // VIEW BLOCKLIST
    if (command === "blocklist") {
      try {
        const list = await sock.fetchBlocklist();

        if (!list || !list.length) {
          return reply("Your WhatsApp blocklist is empty.");
        }

        return reply(
          "╭━━〔 🚫 BLOCKLIST 〕━━╮\n" +
          list.map((jid, i) => `${i + 1}. ${jid}`).join("\n") +
          "\n╰━━━━━━━━━━━━━━━━╯"
        );
      } catch (error) {
        return reply(`❌ Could not fetch blocklist: ${error.message}`);
      }
    }

    // DISAPPEARING MESSAGE DEFAULT
    if (command === "setdisappearing") {
      const durations = {
        off: 0,
        "24h": 86400,
        "7d": 604800,
        "90d": 7776000
      };

      const duration = durations[mode];

      if (duration === undefined) {
        return reply("Usage: .setdisappearing off|24h|7d|90d");
      }

      try {
        if (typeof sock.updateDefaultDisappearingMode !== "function") {
          return reply("❌ Your Baileys version does not support this setting.");
        }

        await sock.updateDefaultDisappearingMode(duration);
        return reply("✅ Default disappearing-message timer updated.");
      } catch (error) {
        return reply(`❌ Could not update timer: ${error.message}`);
      }
    }

    return reply("❌ Unknown owner command. Use .ownerhelp");
  }
};
