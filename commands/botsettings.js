const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "botsettings.json");
function load() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); }
  catch {
    return {
      prefix: ".", mode: "public", autoread: false, autostatus: false,
      autolike: false, autoreact: false, antibot: false, antilink: false,
      welcome: false, goodbye: false, botName: "FACELESS X MD",
      botBio: "FACELESS X MD - Multi Session Bot", ownerNumber: ""
    };
  }
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function syncToGlobal(db) {
  try {
    global.db = global.db || {}; global.db.settings = global.db.settings || {};
    if (db.prefix) global.db.settings.prefix = db.prefix;
    if (db.mode) global.db.settings.mode = db.mode;
    if (typeof db.autoread === "boolean") global.db.settings.autoread = db.autoread;
    if (typeof db.autostatus === "boolean") global.db.settings.autostatus = db.autostatus;
    if (typeof db.autolike === "boolean") global.db.settings.autolike = db.autolike;
    if (typeof db.autoreact === "boolean") global.db.settings.autoreact = db.autoreact;
    if (typeof db.antibot === "boolean") global.db.settings.antibot = db.antibot;
    if (typeof db.antilink === "boolean") global.db.settings.antilink = db.antilink;
    globalThis.botSettings = db; globalThis.botPrefix = db.prefix; globalThis.botMode = db.mode;
  } catch {}
}
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
// PAIRED OWNER = sock.user.id | MAIN OWNER = config.mainOwner + env MAIN_OWNER
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

module.exports = {
  name: "botsettings",
  aliases: ["bsettings", "settings", "botset", "config"],
  desc: "All bot settings in one file",
  category: "Bot",
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] }; // NO hardcoded number

    const senderIds = getSenderIds(m, sender);
    const isPaired = isPairedOwner(sock, senderIds);
    const isMain = isMainOwner(senderIds, config);
    const isOwnerNow = isAnyOwner(sock, m, sender, config);

    const db = load();
    syncToGlobal(db);
    const action = (args[0] || "show").toLowerCase();
    const key = (args[1] || "").toLowerCase();
    const value = args.slice(2).join(" ");

    // SHOW - Paired + Main fit view. Group Admin NO fit (bot-level, not group-level)
    if (action === "show" || action === "list" || action === "menu") {
      if (!isOwnerNow) return reply("🔐 Owner only. Group Admin cannot view bot settings.");
      const livePrefix = global.db?.settings?.prefix || db.prefix;
      const liveMode = global.db?.settings?.mode || db.mode;
      return reply(
        `⚙️ *BOT SETTINGS*\n` +
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 🤖 Bot Name: ${db.botName}\n` +
        `┃ 📝 Bio: ${db.botBio}\n` +
        `┃ 🔣 Prefix: ${livePrefix} (live)\n` +
        `┃ 🌐 Mode: ${liveMode} (live)\n` +
        `┃ 👁️ AutoRead: ${db.autoread ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 📱 AutoStatus: ${db.autostatus ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ❤️ AutoLike: ${db.autolike ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 😍 AutoReact: ${db.autoreact ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🤖 AntiBot: ${db.antibot ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🔗 AntiLink: ${db.antilink ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👋 Welcome: ${db.welcome ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👋 Goodbye: ${db.goodbye ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👑 Main Owner: ${(config?.mainOwner?.[0] || process.env.MAIN_OWNER || "set via MAIN_OWNER env")}\n` +
        `┃ 👤 Paired Owner: ${digits(sock?.user?.id) || "not paired"}\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ *HOW TO CHANGE:*\n` +
        `┃ .botsettings set prefix !\n` +
        `┃ .botsettings set mode private\n` +
        `┃ .botsettings set autoread on\n` +
        `┃ .botsettings set botname FACELESS\n` +
        `┃ .botsettings set botbio My Bot\n` +
        `┃ .botsettings toggle autostatus\n` +
        `┃ .botsettings reset (Main Owner only)\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    // SET - Paired + Main fit set normal settings, BUT owner/reset = Main Only
    if (action === "set") {
      if (!isOwnerNow) return reply("🔐 Owner only. Group Admin cannot change bot settings.");
      if (!key) return reply("Usage: .botsettings set <key> <value>\nKeys: prefix, mode, botname, botbio, owner");
      // DANGEROUS: set owner = Main Owner only
      if (key === "owner" && !isMain) return reply("🔐 Only Main Owner (creator) can change owner.");
      const boolKeys = ["autoread", "autostatus", "autolike", "autoreact", "antibot", "antilink", "welcome", "goodbye"];
      if (boolKeys.includes(key)) {
        if (!["on", "off"].includes(value.toLowerCase())) return reply(`Usage: .botsettings set ${key} on/off`);
        db[key] = value.toLowerCase() === "on";
      } else if (key === "prefix") {
        if (!value) return reply("Usage: .botsettings set prefix !");
        db.prefix = value;
      } else if (key === "mode") {
        if (!["public", "private", "self"].includes(value.toLowerCase())) return reply("Usage: .botsettings set mode public/private/self");
        db.mode = value.toLowerCase();
      } else if (key === "botname" || key === "name") {
        if (!value) return reply("Usage: .botsettings set botname FACELESS");
        db.botName = value;
        try { await sock.updateProfileName(value); } catch (e) { console.log(`[BOTSETTINGS-NAME-FAIL] ${e.message}`); }
      } else if (key === "botbio" || key === "bio") {
        if (!value) return reply("Usage: .botsettings set botbio Hello");
        db.botBio = value;
        try { await sock.updateProfileStatus(value); } catch (e) { console.log(`[BOTSETTINGS-BIO-FAIL] ${e.message}`); }
      } else if (key === "owner") {
        db.ownerNumber = digits(value);
      } else {
        return reply(`❌ Unknown key: ${key}\nKeys: prefix, mode, botname, botbio, owner, autoread, autostatus, autolike, autoreact, antibot, antilink, welcome, goodbye`);
      }
      save(db); syncToGlobal(db);
      return reply(`✅ Setting updated:\n${key} = ${value || db[key]}\nApplied live ✅`);
    }

    if (action === "toggle") {
      if (!isOwnerNow) return reply("🔐 Owner only.");
      if (!key) return reply("Usage: .botsettings toggle <key>");
      if (!(key in db)) return reply(`❌ Unknown key: ${key}`);
      if (typeof db[key] !== "boolean") return reply(`❌ ${key} is not ON/OFF, use .botsettings set ${key} <value>`);
      db[key] = !db[key];
      save(db); syncToGlobal(db);
      return reply(`✅ ${key} is now ${db[key] ? "✅ ON" : "❌ OFF"} (applied live)`);
    }

    // RESET - Main Owner ONLY (dangerous)
    if (action === "reset") {
      if (!isMain) return reply("🔐 Only Main Owner (creator) can reset bot settings. Paired Owner cannot.");
      try { fs.unlinkSync(FILE); } catch {}
      const fresh = load(); syncToGlobal(fresh);
      return reply("✅ Bot settings reset to default.\nPrefix: .\nMode: public");
    }

    return reply("❌ Usage:\n.botsettings show\n.botsettings set prefix !\n.botsettings toggle autoread\n.botsettings reset");
  }
};
