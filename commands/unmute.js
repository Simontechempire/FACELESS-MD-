const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
  return path.join("./database", `mute_${botId}.json`);
}

function load(botId) {
  try {
    const file = getFile(botId);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return {}; }
}

function save(botId, data) {
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

module.exports = {
  name: "unmute",
  aliases: ["unmutegroup"],
  desc: "Unmute group",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, number, isOwner, config, reply, sock }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) {
      return reply("❌ This command works inside groups only.");
    }

    // FIX 1: Admin check added - anyone could unmute before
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

    // FIX 2: Use `number` directly from loader - not arguments[0]
    // number = session owner number = botId, so it clears the correct file
    const botId = digits(number);
    if (!botId) {
      return reply("❌ Bot identity unavailable.");
    }

    // FIX 3: fs/path at top, not inside execute
    const db = load(botId);
    db[chat] = { enabled: false, until: null };
    save(botId, db);

    return reply("🔊 Group unmuted.\n\nStatus: ❌ UNMUTED\nEveryone can talk now.");
  }
};
