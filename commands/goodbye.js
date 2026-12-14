const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}

// FIX: Per-group ON/OFF - so it does NOT send to every group
const DIR = "./database";
const FILE = path.join(DIR, "goodbye.json");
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

async function sendGoodbye(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const user = digits(jid);
    const msg = `┏━━━━━━━━━━━━━━━━━❍\n┃ 👋 *GOODBYE*\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata.subject}*\n┃ ╼⟡ @${user} left the group 👋\n┃ ├╼⟡ Members: ${metadata.participants.length}\n┃ ├╼⟡ We will miss you!\n┗━━━━━━━━━━━━━━━━━❍`;
    await sock.sendMessage(chat, { text: msg, mentions: [jid] });
  } catch {}
}

module.exports = {
  name: "goodbye",
  aliases: ["bye", "left"],
  desc: "Goodbye members who leave - only enabled groups",
  category: "Group",
  ownerOnly: false,

  // AUTO - called by your main file on group-participants.update
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "remove") return;
    const chat = update.id;
    if (!chat.endsWith("@g.us")) return;

    // FIX 1: Only if goodbye is ON for THIS group
    const db = loadDB();
    if (!db[chat]) return; // OFF by default - will NOT send to every group

    for (const jid of update.participants) {
      // FIX 2: Don't say goodbye to bot itself
      if (digits(jid) === digits(sock.user?.id)) continue;
      // FIX 3: Only send to THIS group (update.id), never loop all groups
      await sendGoodbye(sock, chat, jid);
      await new Promise(r => setTimeout(r, 500));
    }
  },

  // .goodbye on / off / status / @user (test)
  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ Groups only.");

    // Admin check for on/off
    const action = (args[0] || "").toLowerCase();
    if (["on", "off", "status"].includes(action)) {
      let isAdmin = false;
      try {
        const metadata = await sock.groupMetadata(chat);
        const p = metadata.participants.find(x => digits(x.id) === digits(sender));
        if (p && (p.admin === "admin" || p.admin === "superadmin")) isAdmin = true;
      } catch {}
      const isMainOwner = (config?.mainOwner || []).map(digits).includes(digits(sender));
      if (!isAdmin && !isOwner && !isMainOwner) return reply("⛔ Only group admins can turn goodbye on/off.");

      const db = loadDB();
      if (action === "on") {
        db[chat] = true; saveDB(db);
        return reply("✅ Goodbye ON for THIS group only.\nWhen someone leaves this group, I will say goodbye here.");
      }
      if (action === "off") {
        delete db[chat]; saveDB(db);
        return reply("❌ Goodbye OFF for this group.");
      }
      if (action === "status") {
        return reply(db[chat] ? "✅ Goodbye is ON for this group." : "❌ Goodbye is OFF for this group.\nUse .goodbye on to enable.");
      }
    }

    // MANUAL TEST - .goodbye @user
    let target = null;
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    if (ctx.mentionedJid?.length) target = ctx.mentionedJid[0];
    if (!target && ctx.participant) target = ctx.participant;
    // FIX: Don't build fake JID from digits - use real participant id
    if (!target && args[0]) {
      try {
        const metadata = await sock.groupMetadata(chat);
        const found = metadata.participants.find(x => digits(x.id) === digits(args[0]));
        if (found) target = found.id;
      } catch {}
    }
    if (!target) return reply("❌ Usage:\n.goodbye on - Enable for this group\n.goodbye off - Disable\n.goodbye @user - Test goodbye");
    await sendGoodbye(sock, chat, target);
  }
};
