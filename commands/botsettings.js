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
function save(d) {
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(d, null, 2));
}

module.exports = {
  name: "botsettings",
  aliases: ["bsettings", "settings", "botset", "config"],
  desc: "All bot settings in one file",
  category: "Bot",
  ownerOnly: true,

  execute: async ({ sock, args, from, sender, isOwner, config, reply }) => {
    if (!isOwner && !(config?.mainOwner || []).map(digits).includes(digits(sender))) {
      return reply("🔐 Owner only.");
    }

    const db = load();
    const action = (args[0] || "show").toLowerCase();
    const key = (args[1] || "").toLowerCase();
    const value = args.slice(2).join(" ");

    // SHOW ALL SETTINGS
    if (action === "show" || action === "list" || action === "menu") {
      return reply(
        `⚙️ *BOT SETTINGS*\n` +
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 🤖 Bot Name: ${db.botName}\n` +
        `┃ 📝 Bio: ${db.botBio}\n` +
        `┃ 🔣 Prefix: ${db.prefix}\n` +
        `┃ 🌐 Mode: ${db.mode}\n` +
        `┃ 👁️ AutoRead: ${db.autoread ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 📱 AutoStatus: ${db.autostatus ? "✅ ON" : "❌ OFF"}\n` +
        `┃ ❤️ AutoLike: ${db.autolike ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 😍 AutoReact: ${db.autoreact ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🤖 AntiBot: ${db.antibot ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🔗 AntiLink: ${db.antilink ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👋 Welcome: ${db.welcome ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👋 Goodbye: ${db.goodbye ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👑 Owner: ${db.ownerNumber || (config?.mainOwner?.[0] || "not set")}\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ *HOW TO CHANGE:*\n` +
        `┃ .botsettings set prefix !\n` +
        `┃ .botsettings set mode private\n` +
        `┃ .botsettings set autoread on\n` +
        `┃ .botsettings set botname FACELESS\n` +
        `┃ .botsettings set botbio My Bot\n` +
        `┃ .botsettings toggle autostatus\n` +
        `┃ .botsettings reset\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    // SET - .botsettings set prefix !
    if (action === "set") {
      if (!key) return reply("Usage: .botsettings set <key> <value>\nKeys: prefix, mode, botname, botbio, owner");
      const boolKeys = ["autoread", "autostatus", "autolike", "autoreact", "antibot", "antilink", "welcome", "goodbye"];
      if (boolKeys.includes(key)) {
        if (!["on", "off"].includes(value.toLowerCase())) return reply(`Usage: .botsettings set ${key} on/off`);
        db[key] = value.toLowerCase() === "on";
        // Apply live to global so main file can read it
        globalThis.botSettings = db;
      } else if (key === "prefix") {
        if (!value) return reply("Usage: .botsettings set prefix !");
        db.prefix = value; globalThis.botPrefix = value;
      } else if (key === "mode") {
        if (!["public", "private", "self"].includes(value.toLowerCase())) return reply("Usage: .botsettings set mode public/private/self");
        db.mode = value.toLowerCase(); globalThis.botMode = db.mode;
      } else if (key === "botname" || key === "name") {
        if (!value) return reply("Usage: .botsettings set botname FACELESS");
        db.botName = value;
        try { await sock.updateProfileName(value); } catch {}
      } else if (key === "botbio" || key === "bio") {
        if (!value) return reply("Usage: .botsettings set botbio Hello");
        db.botBio = value;
        try { await sock.updateProfileStatus(value); } catch {}
      } else if (key === "owner") {
        db.ownerNumber = digits(value);
      } else {
        return reply(`❌ Unknown key: ${key}\nKeys: prefix, mode, botname, botbio, owner, autoread, autostatus, autolike, autoreact, antibot, antilink, welcome, goodbye`);
      }
      save(db);
      globalThis.botSettings = db;
      return reply(`✅ Setting updated:\n${key} = ${value || db[key]}`);
    }

    // TOGGLE - .botsettings toggle autoread
    if (action === "toggle") {
      if (!key) return reply("Usage: .botsettings toggle <key>");
      if (!(key in db)) return reply(`❌ Unknown key: ${key}`);
      if (typeof db[key] !== "boolean") return reply(`❌ ${key} is not ON/OFF, use .botsettings set ${key} <value>`);
      db[key] = !db[key];
      save(db); globalThis.botSettings = db;
      return reply(`✅ ${key} is now ${db[key] ? "✅ ON" : "❌ OFF"}`);
    }

    // RESET
    if (action === "reset") {
      try { fs.unlinkSync(FILE); } catch {}
      globalThis.botSettings = load();
      return reply("✅ Bot settings reset to default.\nPrefix: .\nMode: public");
    }

    return reply("❌ Usage:\n.botsettings show\n.botsettings set prefix !\n.botsettings toggle autoread\n.botsettings reset");
  }
};
