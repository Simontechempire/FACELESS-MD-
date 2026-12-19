"use strict";

// Commands/prefix.js
// FACELESS X MD - REAL MULTI-SESSION PREFIX MANAGER
// Owner only | Persistent storage | No hardcoded owner number

const fs = require("fs");
const path = require("path");

// ===============================
// DATABASE
// ===============================

const DB_DIR = path.resolve(__dirname, "../database");
const LEGACY_FILE = path.join(DB_DIR, "botsettings.json");

const DEFAULTS = {
  prefix: ".",
  mode: "public",
  autoread: false,
  autostatus: false,
  autolike: false,
  autoreact: false,
  antibot: false,
  antilink: false,
  welcome: false,
  goodbye: false,
  botName: "FACELESS X MD",
  botBio: "FACELESS X MD - Multi Session Bot",
  ownerNumber: "",
  fixit: false
};

function digits(value) {
  return String(value || "")
    .split(":")[0]
    .replace(/\D/g, "");
}

function sessionKey(sock, ctx) {
  const candidates = [
    ctx?.botId,
    ctx?.sessionId,
    ctx?.sessionKey,
    sock?.sessionId,
    sock?.user?.id,
    sock?.user?.lid
  ];

  for (const candidate of candidates) {
    const id = digits(candidate);
    if (id) return id;
  }

  return "default";
}

function databaseFile(key) {
  return path.join(DB_DIR, `botsettings_${key}.json`);
}

function load(key) {
  fs.mkdirSync(DB_DIR, { recursive: true });

  const file = databaseFile(key);

  if (fs.existsSync(file)) {
    const data = JSON.parse(fs.readFileSync(file, "utf8"));

    return {
      ...DEFAULTS,
      ...data
    };
  }

  // One-time migration from the previous shared database.
  if (fs.existsSync(LEGACY_FILE)) {
    const legacy = JSON.parse(
      fs.readFileSync(LEGACY_FILE, "utf8")
    );

    return {
      ...DEFAULTS,
      ...legacy
    };
  }

  return { ...DEFAULTS };
}

function save(key, data) {
  fs.mkdirSync(DB_DIR, { recursive: true });

  const file = databaseFile(key);
  const temporary = `${file}.tmp`;

  fs.writeFileSync(
    temporary,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  fs.renameSync(temporary, file);
}

// ===============================
// OWNER VERIFICATION
// ===============================

function getSenderIds(m, sender) {
  const ids = new Set();

  function add(value) {
    const id = digits(value);
    if (id) ids.add(id);
  }

  add(sender);
  add(m?.sender);
  add(m?.key?.participant);
  add(m?.key?.participantAlt);
  add(m?.key?.remoteJidAlt);

  // Private chats: remoteJid is also the sender.
  const remote = m?.key?.remoteJid;

  if (
    remote &&
    !remote.endsWith("@g.us") &&
    !remote.endsWith("@broadcast")
  ) {
    add(remote);
  }

  return ids;
}

function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;

  const botIds = [
    digits(sock.user.id),
    digits(sock.user.lid)
  ].filter(Boolean);

  return botIds.some(id => ids.has(id));
}

function isMainOwner(ids, config, db) {
  const configured = [];

  function collect(value) {
    if (Array.isArray(value)) {
      configured.push(...value);
    } else if (typeof value === "string" && value.trim()) {
      configured.push(...value.split(","));
    }
  }

  collect(config?.mainOwner);
  collect(config?.ownerNumber);
  collect(config?.owner);
  collect(db?.ownerNumber);

  collect(process.env.MAIN_OWNER);
  collect(process.env.OWNER_NUMBER);

  const owners = configured.map(digits).filter(Boolean);

  return [...ids].some(id => owners.includes(id));
}

function isAnyOwner(sock, m, sender, config, db, ctx) {
  // Trust an owner flag only when explicitly supplied by the handler.
  if (ctx?.isOwner === true || m?.isOwner === true) {
    return true;
  }

  const ids = getSenderIds(m, sender);

  return (
    isPairedOwner(sock, ids) ||
    isMainOwner(ids, config, db)
  );
}

// ===============================
// PREFIX VALIDATION
// ===============================

function validPrefix(value) {
  if (typeof value !== "string") return false;

  const prefix = value.trim();

  if (!prefix) return false;
  if ([...prefix].length > 3) return false;
  if (/\s/.test(prefix)) return false;
  if (/[a-zA-Z0-9]/.test(prefix)) return false;

  return true;
}

// ===============================
// GLOBAL / SESSION SYNC
// ===============================

function syncToSession(sock, config, db) {
  // Session-specific settings.
  sock.botSettings = db;
  sock.prefix = db.prefix;
  sock.botPrefix = db.prefix;

  // Update the active handler configuration.
  if (config && typeof config === "object") {
    config.prefix = db.prefix;
  }

  // Compatibility for older single-session handlers.
  globalThis.botSettings = db;
  globalThis.botPrefix = db.prefix;
  globalThis.prefix = db.prefix;
  globalThis.PREFIX = db.prefix;

  if (globalThis.config) {
    globalThis.config.prefix = db.prefix;
  }
}

// ===============================
// COMMAND
// ===============================

module.exports = {
  name: "prefix",

  aliases: [
    "setprefix",
    "botprefix"
  ],

  desc: "Change bot prefix",
  category: "Bot",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender;
    let isOwner, config, reply, ctx;

    if (a?.sock) {
      ctx = a;

      ({
        sock,
        m,
        args = [],
        from,
        sender,
        isOwner,
        config,
        reply
      } = a);
    } else {
      sock = a;
      m = b;
      ctx = c || {};

      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid || m?.chat || m?.from;
      sender = ctx.sender;
      isOwner = ctx.isOwner;
      config = ctx.config;
      reply = ctx.reply || m?.reply;
    }

    if (!sock || !m || !from) {
      throw new Error("Invalid prefix command context.");
    }

    if (!reply) {
      reply = async text => {
        return sock.sendMessage(
          from,
          { text },
          { quoted: m }
        );
      };
    }

    const key = sessionKey(sock, ctx);
    const db = load(key);

    // ===============================
    // OWNER ONLY
    // ===============================

    if (!isAnyOwner(sock, m, sender, config, db, {
      ...ctx,
      isOwner
    })) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍
┃ 🔥 *OWNER ONLY*
┗━━━━━━━━━━━━━━━━━❍
┃ Only the bot owner can
┃ change the command prefix.
┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    // Sync current prefix.
    syncToSession(sock, config, db);

    // ===============================
    // SHOW CURRENT PREFIX
    // ===============================

    if (!args[0]) {
      return reply(
        `┏━━━━━━━━━━━━━━━━━❍
┃ 🔥 *PREFIX SETTINGS*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ Current: *${db.prefix}*
┃
┃ Change:
┃ ${db.prefix}prefix !
┃
┃ Example:
┃ ${db.prefix}ping
┃
┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    // ===============================
    // VALIDATE NEW PREFIX
    // ===============================

    const value = String(args[0]).trim();

    if (!validPrefix(value)) {
      return reply(
        `❌ *INVALID PREFIX*

Use 1-3 special characters.

Examples:
.prefix !
.prefix $
.prefix #
.prefix !!

Letters, numbers and spaces
are not allowed.`
      );
    }

    // ===============================
    // SAVE NEW PREFIX
    // ===============================

    const old = db.prefix;

    if (old === value) {
      return reply(`ℹ️ Prefix is already *${value}*.`);
    }

    db.prefix = value;

    try {
      save(key, db);
      syncToSession(sock, config, db);
    } catch (error) {
      console.error("[PREFIX SAVE ERROR]", error);

      return reply(
        "❌ Failed to save prefix. Your previous prefix remains active."
      );
    }

    // ===============================
    // SUCCESS
    // ===============================

    return reply(
      `┏━━━━━━━━━━━━━━━━━❍
┃ 🔥 *PREFIX CHANGED*
┗━━━━━━━━━━━━━━━━━❍
┃
┃ Old: *${old}*
┃ New: *${value}*
┃
┃ New commands:
┃ ${value}menu
┃ ${value}ping
┃ ${value}help
┃
┃ Old prefix: *${old}*
┃ is no longer active.
┃
┃ 💾 Saved successfully.
┃ 👑 Owner authorized.
┗━━━━━━━━━━━━━━━━━❍

© 2026 FACELESS TECH`
    );
  }
};
