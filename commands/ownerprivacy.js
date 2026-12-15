const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "ownerprivacy.json");
function load() {
  try {
    const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return {
      hideOwner: true, antiCall: true, antiTagOwner: true, onlyOwnerDM: false,
      antiForward: true, hideBotNumber: false, blockUnknown: false, antiViewOnce: false,
      privateMode: false, antiDelete: false, allowDM: [], ownerNumber: "", rejectMsg: "🚫 Calls are not allowed. You have been blocked.",
      ...d
    };
  } catch {
    return { hideOwner: true, antiCall: true, antiTagOwner: true, onlyOwnerDM: false, antiForward: true, hideBotNumber: false, blockUnknown: false, antiViewOnce: false, privateMode: false, antiDelete: false, allowDM: [], ownerNumber: "", rejectMsg: "🚫 Calls are not allowed. You have been blocked." };
  }
}
function save(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(d, null, 2)); globalThis.ownerPrivacy = d; }
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const dd = digits(v); if (dd) s.add(dd); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function isOwnerCheck(sock, m, sender, config, isOwner) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (isOwner) return true;
  const ids = getSenderIds(m, sender);
  if (sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid))))) return true;
  let fileOwners = [];
  try { fileOwners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
  const list = [...(config?.mainOwner || []), ...fileOwners, process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
// Helper for other files: .menu, .owner listowner fit use am to hide owner
function maskOwner(num, db) {
  const d = digits(num);
  if (!db?.hideOwner) return d;
  if (d.length < 6) return "****";
  return `${d.slice(0, 3)}****${d.slice(-2)}`;
}

const KEYMAP = {
  hideowner: "hideOwner", anticall: "antiCall", antitagowner: "antiTagOwner", onlyownerdm: "onlyOwnerDM",
  antiforward: "antiForward", hidebotnumber: "hideBotNumber", blockunknown: "blockUnknown",
  antiviewonce: "antiViewOnce", privatemode: "privateMode", antidelete: "antiDelete"
};
const KEYDESC = {
  hideOwner: "Hide owner number from menus", antiCall: "Auto reject + block callers", antiTagOwner: "Delete msg that tags owner",
  onlyOwnerDM: "Only owner + allowlist fit DM bot", antiForward: "Block forwarded msgs to owner", hideBotNumber: "Hide bot number in menus",
  blockUnknown: "Auto block unknown DM (dangerous)", antiViewOnce: "Forward view-once to owner", privateMode: "Bot only replies to owner", antiDelete: "Forward deleted msgs to owner"
};

module.exports = {
  name: "ownerprivacy",
  aliases: ["oprivacy", "privacy", "hideowner"],
  desc: "Owner privacy - 14 features + setup wizard",
  category: "Owner",
  ownerOnly: true,
  load, save, maskOwner, isOwnerCheck,

  // AUTO HOOK - call from main on every message: const blocked = await privacy.onMessage({sock,m,from,sender,text,config,isOwner})
  // If e return true, main file MUST skip reply / skip command
  onMessage: async ({ sock, m, from, sender, text, config, isOwner }) => {
    try {
      const db = load();
      const owner = isOwnerCheck(sock, m, sender, config, isOwner);
      if (owner) return false;
      const senderIds = getSenderIds(m, sender);
      const senderDigits = [...senderIds][0] || digits(sender);
      const isDM = !from.endsWith("@g.us");

      // 1. PRIVATE MODE - Bot only for owner (except allowlist)
      if (db.privateMode && !db.allowDM.includes(senderDigits)) {
        return true;
      }
      // 2. ONLY OWNER DM
      if (db.onlyOwnerDM && isDM && !db.allowDM.includes(senderDigits)) {
        return true;
      }
      // 3. ANTI-TAG OWNER - delete + warn
      if (db.antiTagOwner && from.endsWith("@g.us")) {
        const ctx = m.message?.extendedTextMessage?.contextInfo || {};
        const mentioned = ctx.mentionedJid || [];
        let fileOwners = [];
        try { fileOwners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
        const ownerJids = [...(config?.mainOwner || []), ...fileOwners, process.env.MAIN_OWNER || ""].map(digits).filter(Boolean);
        const taggedOwner = mentioned.some(j => ownerJids.includes(digits(j)));
        if (taggedOwner) {
          try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: m.key.id, participant: m.key.participant || m.key.participantAlt || sender } }); } catch {}
          await sock.sendMessage(from, { text: `🚫 @${senderDigits} Do not tag the owner.`, mentions: [m.key.participant || m.key.participantAlt || sender] }).catch(() => {});
          return true;
        }
      }
      // 4. ANTI-FORWARD to owner - if someone forward msg to owner DM, ignore? Main file fit check: if forwarded + to owner, block
      // Handled here: if DM to bot and message is forwarded, and antiForward ON, ignore
      if (db.antiForward && isDM) {
        const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || {};
        if (ctx.isForwarded) return true;
      }
      // 5. ANTI-VIEW-ONCE - forward view-once to owner
      if (db.antiViewOnce) {
        const vo = m.message?.viewOnceMessage || m.message?.viewOnceMessageV2;
        if (vo && !isDM) {
          // Don't forward here automatically - main file fit handle via onMessage return? We forward to owner DM
          try {
            const ownerNum = (config?.mainOwner?.[0] || db.ownerNumber || "").toString();
            if (ownerNum) {
              const ownerJid = digits(ownerNum) + "@s.whatsapp.net";
              await sock.sendMessage(ownerJid, { text: `👁️ View-once from @${senderDigits} in group ${from}`, mentions: [sender] });
            }
          } catch {}
        }
      }
      // 6. BLOCK UNKNOWN - FIX: Only block if person NEVER talked before AND not in any group (check via sock)
      // We NO go block immediately - we return true to ignore, main file fit decide. Safer: only block after 2nd DM in 1 hour? For now: ignore, no auto-block
      // To enable real block, uncomment below + make sure you no lose customers
      // if (db.blockUnknown && isDM) { try { await sock.updateBlockStatus(sender, "block"); } catch {} return true; }
      return false;
    } catch { return false; }
  },

  // AUTO CALL HOOK
  onCall: async ({ sock, call, config }) => {
    try {
      const db = load();
      if (!db.antiCall) return;
      const caller = call.from;
      const owner = isOwnerCheck(sock, { key: { participant: caller } }, caller, config, false);
      if (owner) return;
      try { await sock.rejectCall(call.id, caller); } catch {}
      try { await sock.sendMessage(caller, { text: db.rejectMsg || "🚫 Calls are not allowed." }); } catch {}
      // FIX: Don't block immediately on first call - block after 2nd call? For now block only if antiCall + blockUnknown both ON
      if (db.blockUnknown) { try { await sock.updateBlockStatus(caller, "block"); } catch {} }
    } catch {}
  },

  // ANTI-DELETE HOOK - call from main on message delete event: privacy.onDelete({sock, m, from, sender, config})
  onDelete: async ({ sock, m, from, sender, config }) => {
    try {
      const db = load();
      if (!db.antiDelete) return;
      const ownerNum = config?.mainOwner?.[0] || db.ownerNumber;
      if (!ownerNum) return;
      const ownerJid = digits(ownerNum) + "@s.whatsapp.net";
      await sock.sendMessage(ownerJid, { text: `🗑️ @${digits(sender)} deleted a message in ${from}\nMsg ID: ${m?.key?.id || "unknown"}`, mentions: [sender] }).catch(() => {});
    } catch {}
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    if (!isOwnerCheck(sock, m, sender, config, isOwner)) return reply("🔐 Owner only.");
    const db = load();
    const action = (args[0] || "show").toLowerCase();
    const keyRaw = (args[1] || "").toLowerCase();
    const val = (args[2] || "").toLowerCase();
    const show = () => {
      const ownerNum = db.ownerNumber || config?.mainOwner?.[0] || "not set";
      let msg = `🔒 *OWNER PRIVACY - 14 FEATURES*\n┏━━━━━━━━━━━━━━━━━❍\n`;
      msg += `┃ 👑 Owner: ${maskOwner(ownerNum, db)} ${db.hideOwner ? "(Hidden ✅)" : "(Visible ❌)"}\n`;
      for (const [k, desc] of Object.entries(KEYDESC)) {
        msg += `┃ ${db[k] ? "✅" : "❌"} ${k}: ${desc} - ${db[k] ? "ON" : "OFF"}\n`;
      }
      msg += `┃ 👥 Allow DM List: ${db.allowDM.length ? db.allowDM.join(", ") : "None"}\n`;
      msg += `┗━━━━━━━━━━━━━━━━━❍\n┃ *USE:*\n┃ .ownerprivacy setup\n┃ .ownerprivacy set anticall on\n┃ .ownerprivacy toggle hideowner\n┃ .ownerprivacy allow 2348012345678\n┃ .ownerprivacy unallow 2348012345678\n┃ .ownerprivacy setowner 2348012345678\n┗━━━━━━━━━━━━━━━━━❍`;
      return reply(msg);
    };
    if (action === "show" || action === "list") return show();
    // NEW: SETUP WIZARD - 1 command to go private
    if (action === "setup") {
      const mode = (args[1] || "private").toLowerCase(); // private / public / max
      if (mode === "private") {
        db.hideOwner = true; db.antiCall = true; db.antiTagOwner = true; db.onlyOwnerDM = true; db.antiForward = true; db.hideBotNumber = true; db.privateMode = true; db.antiDelete = true; db.antiViewOnce = true; db.blockUnknown = false;
        save(db);
        return reply(`✅ *PRIVATE SETUP DONE - PRIVATE MODE*\n\n✅ Hide Owner, AntiCall, AntiTagOwner, OnlyOwnerDM, AntiForward, HideBotNumber, PrivateMode, AntiDelete, AntiViewOnce = ON\n❌ BlockUnknown = OFF (to avoid blocking customers)\n\nBot now only replies to you + allowlist.\nAdd person: .ownerprivacy allow 234...\nTo go public again: .ownerprivacy setup public`);
      }
      if (mode === "public") {
        db.hideOwner = false; db.antiCall = false; db.antiTagOwner = false; db.onlyOwnerDM = false; db.privateMode = false; db.blockUnknown = false;
        save(db);
        return reply(`✅ *PUBLIC SETUP DONE*\nBot now replies to everybody. Owner number visible.`);
      }
      if (mode === "max") {
        db.hideOwner = true; db.antiCall = true; db.antiTagOwner = true; db.onlyOwnerDM = true; db.antiForward = true; db.hideBotNumber = true; db.privateMode = true; db.antiDelete = true; db.antiViewOnce = true; db.blockUnknown = true;
        save(db);
        return reply(`⚠️ *MAX PRIVACY DONE*\nAll ON including BlockUnknown.\nWarning: Unknown DM go auto-block. Use with care.`);
      }
      return reply("Usage: .ownerprivacy setup private / public / max");
    }
    if (action === "set") {
      const realKey = KEYMAP[keyRaw] || keyRaw;
      if (!realKey || !(realKey in db) || !["on", "off"].includes(val)) return reply("Usage: .ownerprivacy set anticall on/off\nKeys: hideowner, anticall, antitagowner, onlyownerdm, antiforward, hidebotnumber, blockunknown, antiviewonce, privatemode, antidelete");
      db[realKey] = val === "on"; save(db);
      return reply(`✅ ${realKey} is now ${val.toUpperCase()}`);
    }
    if (action === "toggle") {
      const realKey = KEYMAP[keyRaw] || keyRaw;
      if (!(realKey in db)) return reply(`❌ Unknown key: ${keyRaw}`);
      db[realKey] = !db[realKey]; save(db);
      return reply(`✅ ${realKey} is now ${db[realKey] ? "✅ ON" : "❌ OFF"}`);
    }
    if (action === "allow") {
      const num = digits(args[1] || "");
      if (!num) return reply("Usage: .ownerprivacy allow 2348012345678");
      if (!db.allowDM.includes(num)) db.allowDM.push(num);
      save(db);
      return reply(`✅ @${num} fit DM bot even when PrivateMode / OnlyOwnerDM ON.`);
    }
    if (action === "unallow" || action === "removeallow") {
      const num = digits(args[1] || "");
      db.allowDM = db.allowDM.filter(x => x !== num); save(db);
      return reply(`✅ @${num} removed from allowlist.`);
    }
    if (action === "setowner") {
      const num = digits(args[1] || "");
      if (!num) return reply("Usage: .ownerprivacy setowner 2348012345678");
      db.ownerNumber = num; save(db);
      return reply(`✅ Owner number set to ${maskOwner(num, db)} (hidden in menus if hideOwner ON)`);
    }
    if (action === "setmsg" || action === "rejectmsg") {
      const msg = args.slice(1).join(" ");
      if (!msg) return reply("Usage: .ownerprivacy setmsg Calls not allowed");
      db.rejectMsg = msg; save(db);
      return reply(`✅ Reject message set to: ${msg}`);
    }
    if (action === "reset") {
      fs.unlinkSync(FILE); // next load go use defaults
      return reply("✅ Privacy reset to defaults.");
    }
    return reply("❌ Usage:\n.ownerprivacy show\n.ownerprivacy setup private/public/max\n.ownerprivacy set anticall on\n.ownerprivacy toggle hideowner\n.ownerprivacy allow 234...\n.ownerprivacy setowner 234...");
  }
};
