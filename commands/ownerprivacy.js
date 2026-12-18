// Commands/ownerprivacy.js - Owner Privacy - ONLY ownerprivacy.json, NO other file
const fs = require("fs");
const path = require("path");

// ═══════════════════════════════════════════
// 1. HELPERS + STORAGE - ONLY THIS FILE
// ═══════════════════════════════════════════
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
const FILE = path.join("./database", "ownerprivacy.json");

const DEFAULTS = {
  hideOwner: true, antiCall: true, antiTagOwner: true, onlyOwnerDM: false,
  antiForward: true, hideBotNumber: false, blockUnknown: false, antiViewOnce: false,
  privateMode: false, antiDelete: false,
  allowDM: [], owners: [], ownerNumber: "", rejectMsg: "🚫 Calls are not allowed. You have been blocked."
};

function load() {
  try {
    const d = JSON.parse(fs.readFileSync(FILE, "utf8"));
    return {
      ...DEFAULTS, ...d,
      allowDM: Array.isArray(d.allowDM) ? d.allowDM.map(digits).filter(Boolean) : [],
      owners: Array.isArray(d.owners) ? d.owners.map(digits).filter(Boolean) : []
    };
  } catch { return { ...DEFAULTS, allowDM: [], owners: [] }; }
}
function save(d) {
  fs.mkdirSync("./database", { recursive: true });
  const out = { ...DEFAULTS, ...d, allowDM: [...new Set((d.allowDM || []).map(digits).filter(Boolean))], owners: [...new Set((d.owners || []).map(digits).filter(Boolean))] };
  fs.writeFileSync(FILE, JSON.stringify(out, null, 2));
  globalThis.ownerPrivacy = out;
  return out;
}

function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}

// ─── FIX: ONLY read from THIS file + config + env. NO owners.json ───
function getOwnerNumbers(config, db) {
  db = db || load();
  return [...(config?.mainOwner || []), ...db.owners, db.ownerNumber, process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
}
function isOwnerCheck(sock, m, sender, config, isOwner) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (isOwner || m?.isOwner) return true;
  const ids = getSenderIds(m, sender);
  if (sock?.user && (ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid))))) return true;
  const list = getOwnerNumbers(config);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAllowedDM(m, sender, db) {
  const ids = getSenderIds(m, sender);
  return [...ids].some(id => db.allowDM.includes(id));
}
function maskOwner(num, db) {
  const d = digits(num);
  if (!db?.hideOwner) return d || "not set";
  if (d.length < 6) return "****";
  return `${d.slice(0, 3)}****${d.slice(-2)}`;
}

// ═══════════════════════════════════════════
// 2. KEYS
// ═══════════════════════════════════════════
const KEYMAP = {
  hideowner: "hideOwner", anticall: "antiCall", antitagowner: "antiTagOwner", onlyownerdm: "onlyOwnerDM",
  antiforward: "antiForward", hidebotnumber: "hideBotNumber", blockunknown: "blockUnknown",
  antiviewonce: "antiViewOnce", privatemode: "privateMode", antidelete: "antiDelete"
};
const KEYDESC = {
  hideOwner: "Hide owner number from menus",
  antiCall: "Auto reject + block callers",
  antiTagOwner: "Delete msg that tags owner",
  onlyOwnerDM: "Only owner + allowlist can DM bot",
  antiForward: "Block forwarded msgs to bot DM",
  hideBotNumber: "Hide bot number in menus",
  blockUnknown: "Auto block unknown DM (dangerous)",
  antiViewOnce: "Alert owner on view-once in group",
  privateMode: "Bot only replies to owner",
  antiDelete: "Alert owner on deleted msgs"
};

// ═══════════════════════════════════════════
// 3. AUTO HOOKS
// ═══════════════════════════════════════════
async function onMessage({ sock, m, from, sender, text, config, isOwner }) {
  try {
    const db = load();
    if (isOwnerCheck(sock, m, sender, config, isOwner)) return false;
    const isDM = !from.endsWith("@g.us");
    const isGroup = from.endsWith("@g.us");

    if (db.privateMode && !isAllowedDM(m, sender, db)) return true;
    if (db.onlyOwnerDM && isDM && !isAllowedDM(m, sender, db)) return true;

    if (db.antiTagOwner && isGroup) {
      const ctx = m.message?.extendedTextMessage?.contextInfo || {};
      const mentioned = ctx.mentionedJid || [];
      const ownerNums = getOwnerNumbers(config, db);
      if (mentioned.some(j => ownerNums.includes(digits(j)))) {
        try { await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: m.key.id, participant: m.key.participant || sender } }); } catch {}
        await sock.sendMessage(from, { text: `🚫 @${digits(sender)} Do not tag the owner.`, mentions: [m.key.participant || sender] }).catch(() => {});
        return true;
      }
    }

    if (db.antiForward && isDM) {
      const msg = m.message || {};
      const ctx = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.stickerMessage?.contextInfo || {};
      if (ctx.isForwarded) return true;
    }

    if (db.antiViewOnce && isGroup) {
      const hasVO = !!(m.message?.viewOnceMessage || m.message?.viewOnceMessageV2 || m.message?.viewOnceMessageV2Extension);
      if (hasVO) {
        const ownerNum = db.ownerNumber || db.owners[0] || config?.mainOwner?.[0] || "";
        if (ownerNum) {
          await sock.sendMessage(digits(ownerNum) + "@s.whatsapp.net", { text: `👁️ View-once from @${digits(sender)} in group ${from}`, mentions: [sender] }).catch(() => {});
        }
      }
    }
    return false;
  } catch { return false; }
}

const callCounts = new Map();
async function onCall({ sock, call, config }) {
  try {
    const db = load();
    if (!db.antiCall) return;
    const caller = call.from;
    if (isOwnerCheck(sock, { key: { participant: caller } }, caller, config, false)) return;
    try { await sock.rejectCall(call.id, caller); } catch {}
    try { await sock.sendMessage(caller, { text: db.rejectMsg }); } catch {}
    const now = Date.now();
    const prev = callCounts.get(caller) || { count: 0, last: 0 };
    const count = (now - prev.last < 3600000) ? prev.count + 1 : 1;
    callCounts.set(caller, { count, last: now });
    if (count >= 2 && db.blockUnknown) { try { await sock.updateBlockStatus(caller, "block"); } catch {} }
  } catch {}
}

async function onDelete({ sock, m, from, sender, config, deletedMsg }) {
  try {
    const db = load();
    if (!db.antiDelete) return;
    const ownerNum = db.ownerNumber || db.owners[0] || config?.mainOwner?.[0];
    if (!ownerNum) return;
    const ownerJid = digits(ownerNum) + "@s.whatsapp.net";
    await sock.sendMessage(ownerJid, { text: `🗑️ @${digits(sender)} deleted a message in ${from}\nMsg ID: ${m?.key?.id || "unknown"}`, mentions: [sender] }).catch(() => {});
    if (deletedMsg) await sock.sendMessage(ownerJid, { forward: deletedMsg }).catch(() => {});
  } catch {}
}

// ═══════════════════════════════════════════
// 4. COMMAND
// ═══════════════════════════════════════════
module.exports = {
  name: "ownerprivacy",
  aliases: ["oprivacy", "privacy", "hideowner"],
  desc: "Owner privacy - 14 features - Only ownerprivacy.json",
  category: "Owner",
  ownerOnly: true,
  load, save, maskOwner, isOwnerCheck, onMessage, onCall, onDelete,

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
      const ownerNum = db.ownerNumber || db.owners[0] || config?.mainOwner?.[0] || "not set";
      let msg = `🔒 *OWNER PRIVACY*\n┏━━━━━━━━━━━━━━━━━❍\n`;
      msg += `┃ 👑 Owner: ${maskOwner(ownerNum, db)} ${db.hideOwner ? "(Hidden ✅)" : "(Visible ❌)"}\n`;
      msg += `┃ 👥 Extra Owners: ${db.owners.length ? db.owners.map(n => maskOwner(n, db)).join(", ") : "None"}\n`;
      for (const [k, desc] of Object.entries(KEYDESC)) msg += `┃ ${db[k] ? "✅" : "❌"} ${k}: ${desc}\n`;
      msg += `┃ 👥 Allow DM: ${db.allowDM.length ? db.allowDM.join(", ") : "None"}\n`;
      msg += `┗━━━━━━━━━━━━━━━━━❍\n┃ *USE:*\n┃ .ownerprivacy setup private / public / max\n┃ .ownerprivacy set anticall on\n┃ .ownerprivacy toggle hideowner\n┃ .ownerprivacy allow 234...\n┃ .ownerprivacy addowner 234...\n┃ .ownerprivacy delowner 234...\n┃ .ownerprivacy setowner 234...\n┗━━━━━━━━━━━━━━━━━❍`;
      return reply(msg);
    };

    if (action === "show" || action === "list") return show();

    if (action === "setup") {
      const mode = (args[1] || "private").toLowerCase();
      if (mode === "private") { save({ ...db, hideOwner: true, antiCall: true, antiTagOwner: true, onlyOwnerDM: true, antiForward: true, hideBotNumber: true, privateMode: true, antiDelete: true, antiViewOnce: true, blockUnknown: false }); return reply(`✅ *PRIVATE SETUP DONE*\n\n✅ All privacy ON except BlockUnknown\nBot only replies to you + allowlist.\nAdd person: .ownerprivacy allow 234...\nPublic: .ownerprivacy setup public`); }
      if (mode === "public") { save({ ...db, hideOwner: false, antiCall: false, antiTagOwner: false, onlyOwnerDM: false, privateMode: false, blockUnknown: false }); return reply(`✅ *PUBLIC SETUP DONE*\nBot replies to everybody.`); }
      if (mode === "max") { save({ ...db, hideOwner: true, antiCall: true, antiTagOwner: true, onlyOwnerDM: true, antiForward: true, hideBotNumber: true, privateMode: true, antiDelete: true, antiViewOnce: true, blockUnknown: true }); return reply(`⚠️ *MAX PRIVACY DONE*\nAll ON including BlockUnknown.`); }
      return reply("Usage: .ownerprivacy setup private / public / max");
    }

    if (action === "set") {
      const realKey = KEYMAP[keyRaw] || keyRaw;
      if (!(realKey in db) || !["on", "off"].includes(val)) return reply("Usage: .ownerprivacy set anticall on/off\nKeys: hideowner, anticall, antitagowner, onlyownerdm, antiforward, hidebotnumber, blockunknown, antiviewonce, privatemode, antidelete");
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
      save(db); return reply(`✅ ${num} can DM bot even when PrivateMode ON.`);
    }
    if (action === "unallow" || action === "removeallow") {
      const num = digits(args[1] || "");
      db.allowDM = db.allowDM.filter(x => x !== num); save(db);
      return reply(`✅ ${num} removed from allowlist.`);
    }

    // ─── NEW: Owners inside SAME file ───
    if (action === "addowner") {
      const num = digits(args[1] || "");
      if (!num) return reply("Usage: .ownerprivacy addowner 2348012345678");
      if (!db.owners.includes(num)) db.owners.push(num);
      if (!db.ownerNumber) db.ownerNumber = num;
      save(db); return reply(`✅ ${maskOwner(num, db)} added as owner (saved in ownerprivacy.json)`);
    }
    if (action === "delowner" || action === "removeowner") {
      const num = digits(args[1] || "");
      db.owners = db.owners.filter(x => x !== num);
      if (db.ownerNumber === num) db.ownerNumber = db.owners[0] || "";
      save(db); return reply(`✅ ${num} removed from owners.`);
    }
    if (action === "setowner") {
      const num = digits(args[1] || "");
      if (!num) return reply("Usage: .ownerprivacy setowner 2348012345678");
      db.ownerNumber = num;
      if (!db.owners.includes(num)) db.owners.push(num);
      save(db); return reply(`✅ Owner set to ${maskOwner(num, db)} (saved in ownerprivacy.json)`);
    }

    if (action === "setmsg" || action === "rejectmsg") {
      const msg = args.slice(1).join(" ");
      if (!msg) return reply("Usage: .ownerprivacy setmsg Calls not allowed");
      db.rejectMsg = msg; save(db);
      return reply(`✅ Reject message set to: ${msg}`);
    }

    if (action === "reset") {
      try { fs.unlinkSync(FILE); } catch {}
      globalThis.ownerPrivacy = { ...DEFAULTS, allowDM: [], owners: [] };
      return reply("✅ Privacy reset to defaults.");
    }

    return reply("❌ Usage:\n.ownerprivacy show\n.ownerprivacy setup private/public/max\n.ownerprivacy set anticall on\n.ownerprivacy toggle hideowner\n.ownerprivacy allow 234...\n.ownerprivacy addowner 234...\n.ownerprivacy setowner 234...");
  }
};
