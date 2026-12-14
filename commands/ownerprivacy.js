const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "ownerprivacy.json");

function load() {
  try { return JSON.parse(fs.readFileSync(FILE, "utf8")); }
  catch {
    return {
      hideOwner: true,       // Hide owner number from menus
      antiCall: true,        // Auto block callers
      antiTagOwner: true,    // Delete msg that tags owner
      onlyOwnerDM: false,    // Only owner can DM bot
      antiForward: true,     // Block forwarded msgs to owner
      hideBotNumber: false,  // Hide bot number
      blockUnknown: false,   // Auto block unknown numbers
      antiViewOnce: false,   // Forward view-once to owner
      privateMode: false     // Bot only replies to owner
    };
  }
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); }
function isOwnerCheck(sender, config, isOwner) {
  return isOwner || (config?.mainOwner || []).map(digits).includes(digits(sender));
}

module.exports = {
  name: "ownerprivacy",
  aliases: ["oprivacy", "privacy", "hideowner"],
  desc: "Owner privacy settings",
  category: "Owner",
  ownerOnly: true,

  // AUTO HOOK - call from main on every message
  onMessage: async ({ sock, m, from, sender, text, config, isOwner }) => {
    try {
      const db = load();
      const senderDigits = digits(sender);
      const owner = isOwnerCheck(sender, config, isOwner);
      if (owner) return false;

      // ANTI-TAG OWNER - delete message that tags owner
      if (db.antiTagOwner) {
        const ctx = m.message?.extendedTextMessage?.contextInfo || {};
        const mentioned = ctx.mentionedJid || [];
        const ownerJids = (config?.mainOwner || []).map(x => digits(x));
        const taggedOwner = mentioned.some(j => ownerJids.includes(digits(j)));
        if (taggedOwner && from.endsWith("@g.us")) {
          try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: m.key.id, participant: m.key.participant || sender } }); } catch {}
          await sock.sendMessage(from, { text: `🚫 @${senderDigits} Do not tag the owner.`, mentions: [m.key.participant || sender] });
          return true;
        }
      }

      // ONLY OWNER DM - bot ignores DM from others
      if (db.onlyOwnerDM && !from.endsWith("@g.us")) {
        return true; // Block - main file should skip reply
      }

      // BLOCK UNKNOWN - auto block numbers not in any group
      if (db.blockUnknown && !from.endsWith("@g.us")) {
        try { await sock.updateBlockStatus(sender, "block"); } catch {}
        return true;
      }
      return false;
    } catch { return false; }
  },

  // AUTO CALL HOOK - call from main on call event
  onCall: async ({ sock, call, config }) => {
    try {
      const db = load();
      if (!db.antiCall) return;
      const caller = call.from;
      const owner = (config?.mainOwner || []).map(digits).includes(digits(caller));
      if (owner) return;
      // Reject call + block
      try { await sock.rejectCall(call.id, caller); } catch {}
      try { await sock.updateBlockStatus(caller, "block"); } catch {}
      try { await sock.sendMessage(caller, { text: "🚫 Calls are not allowed. You have been blocked." }); } catch {}
    } catch {}
  },

  execute: async ({ sock, args, from, sender, isOwner, config, reply }) => {
    if (!isOwnerCheck(sender, config, isOwner)) return reply("🔐 Owner only.");
    const db = load();
    const action = (args[0] || "show").toLowerCase();
    const key = (args[1] || "").toLowerCase();
    const val = (args[2] || "").toLowerCase();

    if (action === "show" || action === "list") {
      const mask = (num) => db.hideOwner ? `${String(num).slice(0, 3)}****${String(num).slice(-2)}` : num;
      const ownerNum = config?.mainOwner?.[0] || db.ownerNumber || "not set";
      return reply(
        `🔒 *OWNER PRIVACY*\n` +
        `┏━━━━━━━━━━━━━━━━━❍\n` +
        `┃ 👑 Owner: ${mask(digits(ownerNum))} ${db.hideOwner ? "(Hidden ✅)" : "(Visible ❌)"}\n` +
        `┃ 📞 AntiCall: ${db.antiCall ? "✅ ON - Callers auto-blocked" : "❌ OFF"}\n` +
        `┃ 🏷️ AntiTagOwner: ${db.antiTagOwner ? "✅ ON - Tagging owner deleted" : "❌ OFF"}\n` +
        `┃ 💬 OnlyOwnerDM: ${db.onlyOwnerDM ? "✅ ON - Others DM blocked" : "❌ OFF"}\n` +
        `┃ 📩 AntiForward: ${db.antiForward ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 👻 HideBotNumber: ${db.hideBotNumber ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🚫 BlockUnknown: ${db.blockUnknown ? "✅ ON - Unknown auto-blocked" : "❌ OFF"}\n` +
        `┃ 👁️ AntiViewOnce: ${db.antiViewOnce ? "✅ ON" : "❌ OFF"}\n` +
        `┃ 🔐 PrivateMode: ${db.privateMode ? "✅ ON - Bot only for owner" : "❌ OFF"}\n` +
        `┗━━━━━━━━━━━━━━━━━❍\n` +
        `┃ *HOW TO USE:*\n` +
        `┃ .ownerprivacy set anticall on\n` +
        `┃ .ownerprivacy toggle hideowner\n` +
        `┃ .ownerprivacy show\n` +
        `┗━━━━━━━━━━━━━━━━━❍`
      );
    }

    if (action === "set") {
      if (!key || !["on", "off"].includes(val)) return reply("Usage: .ownerprivacy set anticall on/off\nKeys: hideowner, anticall, antitagowner, onlyownerdm, antiforward, hidebotnumber, blockunknown, antiviewonce, privatemode");
      if (!(key in db)) {
        // Map antitagowner -> antiTagOwner etc
        const map = { hideowner: "hideOwner", anticall: "antiCall", antitagowner: "antiTagOwner", onlyownerdm: "onlyOwnerDM", antiforward: "antiForward", hidebotnumber: "hideBotNumber", blockunknown: "blockUnknown", antiviewonce: "antiViewOnce", privatemode: "privateMode" };
        const realKey = map[key];
        if (!realKey) return reply(`❌ Unknown key: ${key}`);
        db[realKey] = val === "on"; save(db); globalThis.ownerPrivacy = db;
        return reply(`✅ ${realKey} is now ${val.toUpperCase()}`);
      }
      db[key] = val === "on"; save(db); globalThis.ownerPrivacy = db;
      return reply(`✅ ${key} is now ${val.toUpperCase()}`);
    }

    if (action === "toggle") {
      const map = { hideowner: "hideOwner", anticall: "antiCall", antitagowner: "antiTagOwner", onlyownerdm: "onlyOwnerDM", antiforward: "antiForward", hidebotnumber: "hideBotNumber", blockunknown: "blockUnknown", antiviewonce: "antiViewOnce", privatemode: "privateMode" };
      const realKey = map[key] || key;
      if (!(realKey in db)) return reply(`❌ Unknown key: ${key}`);
      db[realKey] = !db[realKey]; save(db); globalThis.ownerPrivacy = db;
      return reply(`✅ ${realKey} is now ${db[realKey] ? "✅ ON" : "❌ OFF"}`);
    }

    return reply("❌ Usage:\n.ownerprivacy show\n.ownerprivacy set anticall on\n.ownerprivacy toggle hideowner");
  }
};
