function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
// PAIRED OWNER = number wey pair bot = sock.user.id (automatic, no hardcoded number)
function isPairedOwner(sock, senderIds) {
  if (!sock?.user) return false;
  const pairedId = digits(sock.user.id);
  const pairedLid = digits(sock.user.lid);
  return senderIds.has(pairedId) || (pairedLid && senderIds.has(pairedLid));
}
// MAIN OWNER = creator = from config / env MAIN_OWNER, NOT hardcoded
function isMainOwner(senderIds, config) {
  const mainList = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of senderIds) if (mainList.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botId = digits(sock.user?.id);
    const botLid = digits(sock.user?.lid);
    for (const p of metadata.participants) {
      const id = digits(p.id); const lid = digits(p.lid);
      const pIds = [id, lid, digits(p.phoneNumber), digits(p.jid)];
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const pid of pIds) if (pid) admins.add(pid);
        for (const pid of pIds) if (pid && (pid === botId || pid === botLid)) botAdmin = true;
      }
    }
    return { admins, botAdmin, metadata };
  } catch { return { admins: new Set(), botAdmin: false, metadata: null }; }
}

function parseDuration(str) {
  if (!str) return 0;
  const m = String(str).toLowerCase().match(/^(\d+)(s|m|h|d)$/);
  if (!m) return 0;
  const n = parseInt(m[1]);
  const mult = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 };
  return n * mult[m[2]];
}

function getDbFile(botNumber) {
  const fs = require("fs"); const path = require("path");
  return { fs, path, file: path.join("./database", `mute_${digits(botNumber)}.json`) };
}
function loadDb(botNumber) {
  const { fs, file } = getDbFile(botNumber);
  try { if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  return {};
}
function saveDb(botNumber, db) {
  const { fs, path, file } = getDbFile(botNumber);
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          const sender = m.key.participant || from;
          const me = digits(sender);
          const botNumber = digits(sock.user?.id);
          const db = loadDb(botNumber);
          const muted = db[from] || {};
          const entry = muted[me];
          if (!entry) {
            // Also check LID alt
            const alt = digits(m.key.participantAlt);
            if (alt && muted[alt]) { /* will be handled via alt check below */ }
            else continue;
          }
          if (entry && entry.expires && Date.now() > entry.expires) {
            delete muted[me]; db[from] = muted; saveDb(botNumber, db); continue;
          }
          const { admins } = await getAdmins(sock, from);
          if (admins.has(me)) continue;
          await sock.sendMessage(from, { delete: m.key }).catch(e => console.log(`[MUTE-DELETE-FAIL] ${e.message}`));
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ MUTE ENGINE ATTACHED`);
}

module.exports = {
  name: "mute",
  aliases: ["mutemember", "silence"],
  desc: "Mute a member - bot deletes their messages",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);
    const senderIds = getSenderIds(m, sender);
    const isAdmin = [...senderIds].some(id => admins.has(id));
    // Paired Owner OR Main Owner OR Group Admin fit mute
    const canMute = isAdmin || isAnyOwner(sock, m, sender, config);
    if (!canMute) return reply("⛔ Only group admins and bot owners can mute members.");
    if (!botAdmin) return reply("❌ I need to be *group admin* to mute. Make me admin first.");

    let target = null;
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo;
    if (ctxInfo?.participant) target = digits(ctxInfo.participant);
    if (!target && ctxInfo?.mentionedJid?.length) target = digits(ctxInfo.mentionedJid[0]);
    if (!target) {
      for (const a of args) {
        if (/^\d+(s|m|h|d)$/i.test(a)) continue;
        if (a.includes("@")) { target = digits(a); break; }
        if (/^\d{10,}$/.test(digits(a))) { target = digits(a); break; }
      }
    }
    let durationStr = ""; let durationMs = 0;
    for (const a of args) { if (/^\d+(s|m|h|d)$/i.test(a)) { durationStr = a; durationMs = parseDuration(a); break; } }
    const reason = args.filter(a => !/^\d+(s|m|h|d)$/i.test(a) && digits(a) !== target && !a.includes("@")).join(" ") || "No reason";
    if (!target || target.length < 10) return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTE*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Usage:\n┃ ├╼⟡ .mute @user\n┃ ├╼⟡ .mute @user 10m\n┃ ├╼⟡ .mute @user 1h No spam\n┃ ├╼⟡ Reply + .mute 30m\n┃ ├╼⟡ .unmute @user\n┗━━━━━━━━━━━━━━━━━❍`);

    const botNumber = digits(sock.user?.id);
    // Cannot mute Main Owner (creator) - Paired Owner CAN be muted by Main Owner only? No - protect Main Owner
    const targetIsMain = [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(target);
    if (targetIsMain) return reply("❌ Cannot mute Main Owner (creator).");
    if (target === botNumber) return reply("❌ Cannot mute bot.");
    // Only Main Owner fit mute another admin
    if (admins.has(target) && !isMainOwner(senderIds, config) && !isPairedOwner(sock, senderIds)) {
      // Actually allow admin to mute admin? No - keep old rule: only Main Owner can mute admin
      if (!isMainOwner(senderIds, config)) return reply("⛔ Cannot mute another admin. Only Main Owner can mute admins.");
    }

    const db = loadDb(botNumber);
    if (!db[chat]) db[chat] = {};
    db[chat][target] = { mutedBy: me, reason, mutedAt: Date.now(), expires: durationMs ? Date.now() + durationMs : 0, duration: durationStr || "permanent" };
    saveDb(botNumber, db);
    if (durationMs > 0) {
      setTimeout(async () => {
        try {
          let cur = loadDb(botNumber);
          if (cur[chat]?.[target]) { delete cur[chat][target]; saveDb(botNumber, cur); await sock.sendMessage(chat, { text: `🔊 @${target} auto-unmuted after ${durationStr}.`, mentions: [target + "@s.whatsapp.net"] }); }
        } catch {}
      }, durationMs);
    }
    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡  🧸 Member muted\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Duration: ${durationStr || "Permanent"}\n┃ ├╼⟡ Reason: ${reason}\n┃ ├╼⟡ Muted by: @${me}\n┃ ├╼⟡ Their messages will be deleted\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .unmute @user to unmute\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
