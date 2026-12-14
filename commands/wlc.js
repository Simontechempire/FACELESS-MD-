const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

// Per-group ON/OFF - so it does NOT send to every group
const DIR = "./database";
const FILE = path.join(DIR, "welcome.json");
function loadDB() {
  try {
    if (!fs.existsSync(FILE)) return {};
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch { return {}; }
}
function saveDB(data) {
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
  } catch {}
}

async function sendWelcome(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const user = digits(jid);
    const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ 🎉 *WELCOME*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ Welcome @${user} 🎉\n┃ ├╼⟡ Members: ${metadata.participants.length}\n┃ ├╼⟡ Read group rules & enjoy!\n┗━━━━━━━━━━━━━━━━━❍`;
    await sock.sendMessage(chat, { text: msg, mentions: [jid] });
  } catch {}
}

module.exports = {
  name: "welcome",
  aliases: ["wel", "hi"],
  desc: "Welcome new members - only enabled groups",
  category: "Group",
  ownerOnly: false,

  // AUTO - called by your main file on group-participants.update
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "add") return;
    const chat = update.id;
    if (!chat.endsWith("@g.us")) return;

    // Only if welcome is ON for THIS group
    const db = loadDB();
    if (!db[chat]) return; // OFF by default - will NOT send to every group

    for (const jid of update.participants) {
      // Don't welcome bot itself
      if (digits(jid) === digits(sock.user?.id)) continue;
      // Only send to THIS group (update.id), never loop all groups
      await sendWelcome(sock, chat, jid);
      await new Promise(r => setTimeout(r, 500));
    }
  },

  // .welcome on / off / status / @user (test)
  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");

    const action = (args[0] || "").toLowerCase();
    if (["on", "off", "status"].includes(action)) {
      let isAdmin = false;
      try {
        const metadata = await sock.groupMetadata(chat);
        const p = metadata.participants.find(x => digits(x.id) === digits(sender));
        if (p && (p.admin === "admin" || p.admin === "superadmin")) isAdmin = true;
      } catch {}
      const isMainOwner = (config?.mainOwner || []).map(digits).includes(digits(sender));
      if (!isAdmin && !isOwner && !isMainOwner) return reply("⛔ Only group admins can turn welcome on/off.");

      const db = loadDB();
      if (action === "on") {
        db[chat] = true; saveDB(db);
        return reply("✅ Welcome ON for THIS group only.\nWhen someone joins this group, I will welcome them here.");
      }
      if (action === "off") {
        delete db[chat]; saveDB(db);
        return reply("❌ Welcome OFF for this group.");
      }
      if (action === "status") {
        return reply(db[chat] ? "✅ Welcome is ON for this group." : "❌ Welcome is OFF for this group.\nUse .welcome on to enable.");
      }
    }

    // MANUAL TEST - .welcome @user
    let target = null;
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    if (ctx.mentionedJid?.length) target = ctx.mentionedJid[0];
    if (!target && ctx.participant) target = ctx.participant;
    if (!target && args[0]) {
      try {
        const metadata = await sock.groupMetadata(chat);
        const found = metadata.participants.find(x => digits(x.id) === digits(args[0]));
        if (found) target = found.id;
      } catch {}
    }
    if (!target) return reply("❌ Usage:\n.welcome on - Enable for this group\n.welcome off - Disable\n.welcome @user - Test welcome");
    await sendWelcome(sock, chat, target);
  }
};
