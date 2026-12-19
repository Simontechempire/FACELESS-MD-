
// ===============================================
// FACELESS TECH - OWNER COMMAND SYSTEM
// File: Commands/owner.js
// Baileys compatible - CommonJS
// ===============================================

const fs = require("fs");
const path = require("path");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

const DB = path.join(process.cwd(), "database");
const OWNER_FILE = path.join(DB, "owners.json");
const BAN_FILE = path.join(DB, "banned.json");
const PREFIX_FILE = path.join(DB, "prefix.json");

const START_TIME = Date.now();

function digits(value) {
  return String(value || "")
    .split(":")[0]
    .replace(/@.*$/, "")
    .replace(/\D/g, "");
}

function normalizeList(value) {
  if (!value) return [];

  return (Array.isArray(value) ? value : [value])
    .map(digits)
    .filter(Boolean);
}

function ensureDB() {
  fs.mkdirSync(DB, { recursive: true });
}

function readJSON(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJSON(file, data) {
  ensureDB();
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

function readOwners() {
  const data = readJSON(OWNER_FILE, []);
  return normalizeList(data);
}

function readBans() {
  const data = readJSON(BAN_FILE, []);
  return normalizeList(data);
}

function saveBans(data) {
  writeJSON(BAN_FILE, [...new Set(normalizeList(data))]);
}

function getSenderIds(m, sender) {
  const ids = new Set();

  [
    sender,
    m?.sender,
    m?.key?.participant,
    m?.key?.participantAlt,
    m?.key?.remoteJidAlt
  ].forEach(value => {
    const id = digits(value);
    if (id) ids.add(id);
  });

  return ids;
}

function getMainOwners(config = {}) {
  return [
    ...normalizeList(config.mainOwner),
    ...normalizeList(config.owners),
    ...normalizeList(config.ownerNumbers),
    ...normalizeList(process.env.MAIN_OWNER),
    ...normalizeList(process.env.OWNER_NUMBER),
    ...normalizeList(process.env.OWNER),
  ];
}

function isMainOwner(ids, config) {
  const owners = [
    ...readOwners(),
    ...getMainOwners(config)
  ];

  return [...ids].some(id => owners.includes(id));
}

function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;

  const botIds = [
    sock.user.id,
    sock.user.lid
  ].map(digits).filter(Boolean);

  return botIds.some(id => ids.has(id));
}

function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner === true) return true;

  const ids = getSenderIds(m, sender);

  return isPairedOwner(sock, ids) ||
    isMainOwner(ids, config);
}

function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

function getContext(m) {
  const message = m?.message || {};

  const types = [
    "extendedTextMessage",
    "imageMessage",
    "videoMessage",
    "documentMessage",
    "stickerMessage",
    "audioMessage"
  ];

  for (const type of types) {
    if (message[type]?.contextInfo) {
      return message[type].contextInfo;
    }
  }

  for (const type of ["viewOnceMessage", "viewOnceMessageV2"]) {
    const inner = message[type]?.message;
    if (!inner) continue;

    for (const key of Object.keys(inner)) {
      if (inner[key]?.contextInfo) return inner[key].contextInfo;
    }
  }

  return {};
}

function getTarget(ctx, args) {
  if (ctx.mentionedJid?.length) {
    return ctx.mentionedJid[0];
  }

  if (ctx.participantAlt) return ctx.participantAlt;
  if (ctx.participant) return ctx.participant;

  if (args[0]) {
    const number = digits(args[0]);

    if (number.length >= 7 && number.length <= 15) {
      return `${number}@s.whatsapp.net`;
    }
  }

  return null;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getPrefix() {
  const data = readJSON(PREFIX_FILE, {});
  return data.prefix || globalThis.botPrefix || ".";
}

const HELP = `
╭━━〔 👑 FACELESS OWNER PANEL 〕━━╮

〔 SYSTEM 〕
.owner help
.owner ping
.owner uptime
.owner runtime
.owner status
.owner stats
.owner restart
.owner shutdown
.owner mode public
.owner mode private
.owner mode self

〔 BROADCAST 〕
.owner broadcast <text>
.owner bgroup <text>
.owner bstatus <text>

〔 PROFILE 〕
.owner setpp
.owner setbio <text>
.owner setname <name>
.owner getpp @user

〔 USER MANAGEMENT 〕
.owner block @user
.owner unblock @user
.owner ban @user
.owner unban @user
.owner banlist
.owner unbanall
.owner check <number>
.owner sendto <number> <message>

〔 GROUPS 〕
.owner join <group link>
.owner leave
.owner allgroups
.owner invite
.owner gcstatus <text>

〔 BOT SETTINGS 〕
.owner setprefix <prefix>
.owner autoread on/off
.owner autostatus on/off

〔 OWNERS 〕
.owner setowner <number>
.owner listowner

〔 SESSION 〕
.owner getsession
.owner pair <number>
.owner clearsession

〔 DATABASE 〕
.owner backup
.owner clearcache

Powered By Faceless Tech
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯
`;

module.exports = {
  name: "owner",
  aliases: ["ownercmd", "ocmd"],
  desc: "Complete owner command system",
  category: "Owner",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, config, reply;

    if (a && a.sock) {
      ({
        sock,
        m,
        args = [],
        from,
        sender,
        config,
        reply
      } = a);
    } else {
      sock = a;
      m = b;

      const ctx = c || {};

      args = ctx.args || [];
      from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender;
      config = ctx.config;
      reply = ctx.reply || m?.reply;
    }

    if (!sock || !m || !from) return;

    if (!reply) {
      reply = async text =>
        sock.sendMessage(from, { text }, { quoted: m });
    }

    config = config || {};

    if (!isAnyOwner(sock, m, sender, config)) {
      return reply("🔐 This command is restricted to the bot owner.");
    }

    const sub = String(args[0] || "help").toLowerCase();
    const rest = args.slice(1);
    const restText = rest.join(" ");
    const ctx = getContext(m);

    const target = getTarget(ctx, rest);
    const targetNumber = digits(target);

    try {

      // HELP
      if (["help", "menu"].includes(sub)) {
        return reply(HELP);
      }

      // PING
      if (sub === "ping") {
        const start = Date.now();
        await reply("🏓 Pong!");
        return;
      }

      // UPTIME
      if (sub === "uptime") {
        return reply(
          `⏰ *BOT UPTIME*\n\n${formatUptime(Date.now() - START_TIME)}`
        );
      }

      // RUNTIME
      if (sub === "runtime") {
        return reply(
          `⏱️ *RUNTIME*\n\nUptime: ${formatUptime(Date.now() - START_TIME)}`
        );
      }

      // RESTART
      if (sub === "restart") {
        await reply("♻️ Restarting bot process...");
        setTimeout(() => process.exit(0), 1000);
        return;
      }

      // SHUTDOWN
      if (sub === "shutdown") {
        await reply("🛑 Shutting down bot...");
        setTimeout(async () => {
          try {
            await sock.end();
          } catch {}
          process.exit(0);
        }, 1000);
        return;
      }

      // MODE
      if (sub === "mode") {
        const mode = String(rest[0] || "").toLowerCase();

        if (!["public", "private", "self"].includes(mode)) {
          return reply("Usage: .owner mode public/private/self");
        }

        globalThis.botMode = mode;

        return reply(`✅ Bot mode set to ${mode}.`);
      }

      // BROADCAST
      if (["broadcast", "bc"].includes(sub)) {
        if (!restText) return reply("Usage: .owner broadcast <text>");

        const groups = await sock.groupFetchAllParticipating();
        let sent = 0;
        let failed = 0;

        for (const jid of Object.keys(groups)) {
          try {
            await sock.sendMessage(jid, {
              text: `📣 *FACELESS BROADCAST*\n\n${restText}`
            });
            sent++;
          } catch {
            failed++;
          }

          await delay(1000);
        }

        return reply(
          `📣 *BROADCAST COMPLETE*\n\nSent: ${sent}\nFailed: ${failed}`
        );
      }

      // GROUP BROADCAST
      if (sub === "bgroup") {
        if (!restText) return reply("Usage: .owner bgroup <text>");

        const groups = await sock.groupFetchAllParticipating();
        let sent = 0;
        let failed = 0;

        for (const jid of Object.keys(groups)) {
          try {
            await sock.sendMessage(jid, { text: restText });
            sent++;
          } catch {
            failed++;
          }

          await delay(1000);
        }

        return reply(`✅ Sent: ${sent}\n❌ Failed: ${failed}`);
      }

      // STATUS BROADCAST
      if (sub === "bstatus") {
        if (!restText) return reply("Usage: .owner bstatus <text>");

        await sock.sendMessage("status@broadcast", {
          text: restText
        });

        return reply("✅ Status update sent.");
      }

      // PROFILE PICTURE
      if (sub === "setpp") {
        const quoted = ctx.quotedMessage;
        let targetMessage = null;

        if (m.message?.imageMessage) {
          targetMessage = m;
        } else if (quoted?.imageMessage) {
          targetMessage = {
            key: {
              remoteJid: from,
              id: ctx.stanzaId,
              participant: ctx.participant,
              participantAlt: ctx.participantAlt,
              fromMe: false
            },
            message: quoted
          };
        }

        if (!targetMessage) {
          return reply("Reply to an image with .owner setpp");
        }

        const buffer = await downloadMediaMessage(
          targetMessage,
          "buffer",
          {},
          {
            logger: sock.logger || { level: "silent" },
            reuploadRequest: sock.updateMediaMessage
          }
        );

        await sock.updateProfilePicture(
          sock.user.id,
          Buffer.from(buffer)
        );

        return reply("✅ Bot profile picture updated.");
      }

      // BLOCK
      if (sub === "block" || sub === "unblock") {
        if (!target) return reply(`Usage: .owner ${sub} @user`);

        await sock.updateBlockStatus(
          target,
          sub === "block" ? "block" : "unblock"
        );

        return reply(`✅ ${sub === "block" ? "Blocked" : "Unblocked"} ${target}`);
      }

      // BAN
      if (sub === "ban") {
        if (!targetNumber) return reply("Usage: .owner ban @user");

        const bans = readBans();

        if (!bans.includes(targetNumber)) {
          bans.push(targetNumber);
        }

        saveBans(bans);

        return reply(`✅ Number ${targetNumber} added to bot ban list.`);
      }

      // UNBAN
      if (sub === "unban") {
        if (!targetNumber) return reply("Usage: .owner unban @user");

        saveBans(readBans().filter(number => number !== targetNumber));

        return reply(`✅ Number ${targetNumber} removed from bot ban list.`);
      }

      // BAN LIST
      if (sub === "banlist") {
        const bans = readBans();

        if (!bans.length) return reply("No banned users.");

        return reply(
          `🚫 *BANNED USERS*\n\n` +
          bans.map((number, index) => `${index + 1}. ${number}`).join("\n")
        );
      }

      // UNBAN ALL
      if (sub === "unbanall") {
        saveBans([]);
        return reply("✅ All bot bans cleared.");
      }

      // JOIN GROUP
      if (sub === "join") {
        const link = rest[0] || "";
        const match = link.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);

        if (!match) return reply("Usage: .owner join https://chat.whatsapp.com/INVITE");

        const jid = await sock.groupAcceptInvite(match[1]);

        return reply(`✅ Joined group: ${jid}`);
      }

      // LEAVE GROUP
      if (sub === "leave") {
        if (!from.endsWith("@g.us")) return reply("Use this command inside a group.");

        await reply("👋 Leaving group...");
        await sock.groupLeave(from);
        return;
      }

      // GROUP LIST
      if (["allgroups", "grouplist"].includes(sub)) {
        const groups = await sock.groupFetchAllParticipating();
        const list = Object.values(groups);

        const output = list.map((group, index) =>
          `${index + 1}. ${group.subject || "Unnamed"}\nMembers: ${group.participants?.length || 0}\nID: ${group.id}`
        );

        return reply(
          `👥 *GROUPS (${list.length})*\n\n` +
          output.join("\n\n").slice(0, 3500)
        );
      }

      // DELETE REPLIED MESSAGE
      if (sub === "del" || sub === "delete") {
        if (!ctx.stanzaId) {
          return reply("Reply to a message with .owner del");
        }

        await sock.sendMessage(from, {
          delete: {
            remoteJid: from,
            fromMe: false,
            id: ctx.stanzaId,
            participant: ctx.participant
          }
        });

        return;
      }

      // PREFIX
      if (sub === "setprefix") {
        const prefix = rest[0];

        if (!prefix || prefix.length > 5) {
          return reply("Usage: .owner setprefix !");
        }

        writeJSON(PREFIX_FILE, { prefix });
        globalThis.botPrefix = prefix;

        return reply(`✅ Prefix saved: ${prefix}\nMake sure your command loader reads database/prefix.json.`);
      }

      // ABOUT
      if (sub === "setbio") {
        if (!restText) return reply("Usage: .owner setbio <bio>");

        await sock.updateProfileStatus(restText);

        return reply("✅ WhatsApp About updated.");
      }

      // PROFILE NAME
      if (sub === "setname") {
        if (!restText) return reply("Usage: .owner setname <name>");

        await sock.updateProfileName(restText);

        return reply("✅ WhatsApp profile name updated.");
      }

      // AUTOREAD
      if (sub === "autoread") {
        const value = String(rest[0] || "").toLowerCase();

        if (!["on", "off"].includes(value)) {
          return reply("Usage: .owner autoread on/off");
        }

        globalThis.autoRead = value === "on";

        return reply(`✅ AutoRead ${value.toUpperCase()}. Handler integration required.`);
      }

      // AUTOSTATUS
      if (sub === "autostatus") {
        const value = String(rest[0] || "").toLowerCase();

        if (!["on", "off"].includes(value)) {
          return reply("Usage: .owner autostatus on/off");
        }

        globalThis.autoStatus = value === "on";

        return reply(`✅ AutoStatus ${value.toUpperCase()}. Handler integration required.`);
      }

      // SESSION INFO
      if (sub === "getsession") {
        return reply(
          `🔑 *SESSION INFORMATION*\n\n` +
          `Bot: ${sock.user?.id || "Unknown"}\n` +
          `Uptime: ${formatUptime(Date.now() - START_TIME)}\n` +
          `Session credentials remain in your server auth folder.`
        );
      }

      // PAIR
      if (sub === "pair") {
        const number = digits(rest[0]);

        if (number.length < 7 || number.length > 15) {
          return reply("Usage: .owner pair 2348012345678");
        }

        const code = await sock.requestPairingCode(number);

        return reply(
          `🔑 *PAIRING CODE*\n\n${code}\n\n` +
          `WhatsApp → Linked Devices → Link with phone number.`
        );
      }

      // LOGOUT
      if (sub === "clearsession") {
        await reply("⚠️ Logging out this WhatsApp session...");
        await sock.logout();
        return;
      }

      // GROUP STATUS
      if (sub === "gcstatus") {
        if (!from.endsWith("@g.us")) return reply("Use inside a group.");
        if (!restText) return reply("Usage: .owner gcstatus <text>");

        return reply(
          "❌ Group status publishing is not a stable, supported public Baileys operation in this version."
        );
      }

      // STATUS
      if (sub === "status") {
        return reply(
          `🤖 *BOT STATUS*\n\n` +
          `Bot: ${sock.user?.id || "Unknown"}\n` +
          `Uptime: ${formatUptime(Date.now() - START_TIME)}\n` +
          `Mode: ${globalThis.botMode || "public"}\n` +
          `Prefix: ${getPrefix()}\n` +
          `Banned: ${readBans().length}`
        );
      }

      // STATS
      if (sub === "stats") {
        const chats = await sock.groupFetchAllParticipating().catch(() => ({}));
        const groups = Object.values(chats);

        const members = groups.reduce(
          (total, group) => total + (group.participants?.length || 0),
          0
        );

        return reply(
          `📊 *BOT STATISTICS*\n\n` +
          `Groups: ${groups.length}\n` +
          `Group members: ${members}\n` +
          `Banned users: ${readBans().length}\n` +
          `Uptime: ${formatUptime(Date.now() - START_TIME)}\n` +
          `Mode: ${globalThis.botMode || "public"}`
        );
      }

      // SEND DM
      if (sub === "sendto") {
        const number = digits(rest[0]);
        const message = rest.slice(1).join(" ");

        if (number.length < 7 || !message) {
          return reply("Usage: .owner sendto 2348012345678 Hello");
        }

        await sock.sendMessage(`${number}@s.whatsapp.net`, {
          text: message
        });

        return reply(`✅ Message sent to ${number}.`);
      }

      // GET PROFILE PICTURE
      if (sub === "getpp") {
        if (!target) return reply("Usage: .owner getpp @user");

        try {
          const url = await sock.profilePictureUrl(target, "image");
          const axios = require("axios");

          const response = await axios.get(url, {
            responseType: "arraybuffer",
            timeout: 30000
          });

          return sock.sendMessage(from, {
            image: Buffer.from(response.data),
            caption: `🖼️ Profile picture: ${targetNumber || target}`
          }, { quoted: m });

        } catch {
          return reply("❌ Profile picture unavailable or private.");
        }
      }

      // CHECK WHATSAPP NUMBER
      if (sub === "check" || sub === "checknumber") {
        const number = digits(rest[0]);

        if (number.length < 7) {
          return reply("Usage: .owner check 2348012345678");
        }

        const result = await sock.onWhatsApp(`${number}@s.whatsapp.net`);

        if (result?.some(item => item.exists)) {
          return reply(`✅ ${number} is registered on WhatsApp.`);
        }

        return reply(`❌ ${number} is not registered on WhatsApp.`);
      }

      // BACKUP INFORMATION
      if (sub === "backup") {
        ensureDB();

        const files = fs.readdirSync(DB);

        return reply(
          `💾 *DATABASE FILES*\n\n` +
          files.map(file => `• ${file}`).join("\n") +
          `\n\nTotal: ${files.length}\n` +
          `This lists files; it does not create an external backup.`
        );
      }

      // ADD OWNER - MAIN OWNER ONLY
      if (sub === "setowner") {
        const ids = getSenderIds(m, sender);

        if (!isMainOwner(ids, config)) {
          return reply("🔐 Only the main owner can add other owners.");
        }

        const number = digits(rest[0] || target);

        if (number.length < 7 || number.length > 15) {
          return reply("Usage: .owner setowner 2348012345678");
        }

        const owners = readOwners();

        if (owners.includes(number)) {
          return reply("This number is already an owner.");
        }

        owners.push(number);
        writeJSON(OWNER_FILE, owners);

        return reply(`✅ Added ${number} as an owner.`);
      }

      // OWNER LIST
      if (sub === "listowner" || sub === "owners") {
        const owners = [
          ...new Set([
            ...readOwners(),
            ...getMainOwners(config)
          ])
        ];

        if (!owners.length) return reply("No owners configured.");

        return reply(
          `👑 *OWNER LIST*\n\n` +
          owners.map((number, index) => `${index + 1}. ${number}`).join("\n")
        );
      }
      // REMOVE OWNER - MAIN OWNER ONLY
      if (sub === "delowner" || sub === "removeowner") {
        const ids = getSenderIds(m, sender);

        if (!isMainOwner(ids, config)) {
          return reply("🔐 Only the main owner can remove owners.");
        }

        const number = digits(rest[0] || target);

        if (!number) return reply("Usage: .owner delowner 2348012345678");

        const owners = readOwners().filter(item => item !== number);
        writeJSON(OWNER_FILE, owners);

        return reply(`✅ Removed ${number} from additional owners.`);
      }

      // GROUP INVITE
      if (["invite", "fetchinvite", "link"].includes(sub)) {
        if (!from.endsWith("@g.us")) return reply("Use inside a group.");

        const code = await sock.groupInviteCode(from);

        return reply(`🔗 https://chat.whatsapp.com/${code}`);
      }

      // CLEAR TEMP CACHE
      if (sub === "clearcache") {
        ensureDB();

        const files = fs.readdirSync(DB).filter(file =>
          /temp|cache/i.test(file)
        );
        let deleted = 0;

        for (const file of files) {
          try {
            fs.unlinkSync(path.join(DB, file));
            deleted++;
          } catch {}
        }

        return reply(`🧹 Deleted ${deleted} matching cache files.`);
      }

      // UNSUPPORTED / DANGEROUS COMMANDS
      if (["eval", "exec"].includes(sub)) {
        return reply(
          "🔒 Remote eval and shell execution are disabled for security."
        );
      }
      return reply("❌ Unknown owner command. Use .owner help");

    } catch (error) {
      console.error("[FACELESS OWNER ERROR]", error);

      return reply(
        `❌ Owner command failed:\n${error.message}`
      );
    }
  }
};
