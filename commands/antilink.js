const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "database");
const LINK_REGEX = /(https?:\/\/|www\.|chat\.whatsapp\.com\/|wa\.me\/|t\.me\/|discord\.gg\/|instagram\.com\/|facebook\.com\/|youtube\.com\/|youtu\.be\/|\bot.py\|tiktok\.com\/)/i;

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
function isPairedOwner(sock, senderIds) {
  if (!sock?.user) return false;
  return senderIds.has(digits(sock.user.id)) || (digits(sock.user.lid) && senderIds.has(digits(sock.user.lid)));
}
function isMainOwner(senderIds, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of senderIds) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

// ✅ FIX: Use SAME botId as sessionManager - sessionBotId / config.botId first, sock.user.id last
// sessionManager passes botId = session.botId (real paired phone). That is the file name for ALL per-session files.
function getBotId(sock, fallback) {
  return digits(fallback || sock?.sessionBotId || sock?.__antilinkBotId || sock?.user?.id || sock?.user?.lid);
}

function getFile(botId) { return path.join(DIR, `antilink_${botId}.json`); }
function load(botId) {
  try { const f = getFile(botId); if (!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; }
}
function save(botId, data) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2)); }
function getWarnFile(botId) { return path.join(DIR, `antilink_warn_${botId}.json`); }
function loadWarn(botId) {
  try { if (!fs.existsSync(getWarnFile(botId))) return {}; return JSON.parse(fs.readFileSync(getWarnFile(botId), "utf8")); } catch { return {}; }
}
function saveWarn(botId, data) { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(getWarnFile(botId), JSON.stringify(data, null, 2)); }

async function getGroupInfo(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set(); let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        for (const pid of pIds) if (botIds.has(pid)) botAdmin = true;
      }
    }
    return { metadata, admins, botAdmin };
  } catch { return { metadata: null, admins: new Set(), botAdmin: false }; }
}
function isAllowed(text, allowlist = []) {
  if (!allowlist.length) return false;
  const t = text.toLowerCase();
  return allowlist.some(w => t.includes(String(w).toLowerCase()));
}
function getText(m) {
  const msg = m.message || {};
  return msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || msg.documentMessage?.caption || msg.viewOnceMessage?.message?.imageMessage?.caption || msg.viewOnceMessage?.message?.videoMessage?.caption || msg.viewOnceMessageV2?.message?.imageMessage?.caption || msg.viewOnceMessageV2?.message?.videoMessage?.caption || "";
}

function attachEngine(sock, config) {
  // ✅ FIX: Always update config + botId, even if already attached. Don't return before updating.
  if (config) {
    sock.__antilinkConfig = config;
    const b = digits(config.botId || config.sessionNumber);
    if (b) sock.__antilinkBotId = b;
  }
  if (!sock || sock.__antilinkAttached) return;
  sock.__antilinkAttached = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try {
      if (type !== 'notify') return;
      for (const m of messages) {
        try {
          if (!m?.message) continue;
          const from = m.key.remoteJid;
          if (!from || !from.endsWith("@g.us")) continue;
          if (m.key.fromMe) continue;
          const text = getText(m);
          if (!text || !LINK_REGEX.test(text)) continue;
          const sender = m.key.participant || m.key.remoteJid;
          const senderIds = getSenderIds(m, sender);
          const me = digits(sender);
          // ✅ Same botId as execute() - sessionBotId first
          const botId = getBotId(sock);
          if (!botId) continue;
          const db = load(botId);
          const setting = db[from];
          if (!setting || !setting.enabled) continue;

          const cfg = sock.__antilinkConfig || config || { mainOwner: [] };
          const { metadata, admins, botAdmin } = await getGroupInfo(sock, from);
          let isAdmin = false;
          for (const id of senderIds) if (admins.has(id)) isAdmin = true;
          if (isAdmin) continue;
          if (isPairedOwner(sock, senderIds) || isMainOwner(senderIds, cfg)) continue;
          if (isAllowed(text, setting.allowlist || [])) continue;
          try { const code = await sock.groupInviteCode(from); if (code && text.includes(code)) continue; } catch {}
          const offenderP = metadata?.participants?.find(p => { const pIds = getAllParticipantIds(p); for (const id of senderIds) if (pIds.has(id)) return true; return false; });
          const offenderJid = offenderP?.id || m.key.participant || (me + "@s.whatsapp.net");
          const mode = setting.mode || "delete";
          if (!botAdmin) {
            const warnFile = path.join(DIR, `antilink_nobotadmin_${botId}.json`);
            let last = 0; try { last = JSON.parse(fs.readFileSync(warnFile, "utf8")).last || 0; } catch {}
            if (Date.now() - last > 5 * 60 * 1000) {
              fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(warnFile, JSON.stringify({ last: Date.now() }));
              await sock.sendMessage(from, { text: "⚠️ Antilink is ON but I am not admin, so I cannot delete links. Make me admin." }).catch(()=>{});
            }
            continue;
          }
          let deleted = false;
          try { await sock.sendMessage(from, { delete: m.key }); deleted = true; } catch (e) { console.log("[ANTILINK] Delete failed:", e.message); }
          if (!deleted) continue;
          if (mode === "delete") { await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed in this group. Message deleted.`, mentions: [offenderJid] }).catch(()=>{}); continue; }
          if (mode === "warn") {
            const warns = loadWarn(botId); const key = `${from}_${me}`;
            warns[key] = (warns[key] || 0) + 1; const count = warns[key]; saveWarn(botId, warns);
            if (count >= 3) {
              delete warns[key]; saveWarn(botId, warns);
              await sock.sendMessage(from, { text: `🚫 @${me} Reached 3 link warnings. Removing from group.`, mentions: [offenderJid] }).catch(()=>{});
              try { await sock.groupParticipantsUpdate(from, [offenderJid], "remove"); } catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }).catch(()=>{}); }
            } else { await sock.sendMessage(from, { text: `⚠️ @${me} Links are not allowed. Warning ${count}/3.`, mentions: [offenderJid] }).catch(()=>{}); }
            continue;
          }
          if (mode === "kick") {
            await sock.sendMessage(from, { text: `🚫 @${me} Links are not allowed. You have been removed.`, mentions: [offenderJid] }).catch(()=>{});
            try { await sock.groupParticipantsUpdate(from, [offenderJid], "remove"); } catch { await sock.sendMessage(from, { text: "⚠️ Could not kick user. Make me admin." }).catch(()=>{}); }
            continue;
          }
        } catch (e) { console.log("[ANTILINK ERROR]", e.message); }
      }
    } catch {}
  });
  console.log(`✅ ANTILINK ENGINE ATTACHED for ${getBotId(sock)}`);
}

module.exports = {
  name: "antilink",
  aliases: ["al", "antilinks"],
  desc: "Anti link - delete / warn / kick + allowlist",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; const cfg = a?.config || b?.config; if (sock) attachEngine(sock, cfg); } catch {} },
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    attachEngine(sock, config);
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");
    const info = await getGroupInfo(sock, chat); const admins = info.admins; const botAdmin = info.botAdmin;
    const senderIds = getSenderIds(m, sender);
    let isSenderAdmin = false; for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true;
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Only group admins and bot owners can configure this.");
    const youAdmin = m?.isAdmin === true || [...senderIds].some(id => admins.has(id));
    // ✅ FIX: Use number / config.botId passed from sessionManager, NOT sock.user.id alone
    const botId = getBotId(sock, number || config?.botId || config?.sessionNumber);
    if (!botId) return reply("❌ Bot not ready yet, try again in 5 seconds.");
    const db = load(botId);
    if (!db[chat]) db[chat] = { enabled: false, mode: "delete", allowlist: [] };
    if (!Array.isArray(db[chat].allowlist)) db[chat].allowlist = [];
    const action = (args[0] || "status").toLowerCase();
    const mode = (args[1] || "").toLowerCase();
    if (action === "on") {
      if (!["delete", "warn", "kick"].includes(mode)) return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Choose a mode:\n┃ ├╼⟡ .antilink on delete\n┃ ├╼⟡ .antilink on warn\n┃ ├╼⟡ .antilink on kick\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍`);
      db[chat].enabled = true; db[chat].mode = mode; save(botId, db);
      const check = load(botId)[chat];
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK ON*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Mode: ${mode.toUpperCase()}\n┃ ├╼⟡ Saved: ${check.enabled ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌ - Make bot admin to delete/kick"}\n┃ ├╼⟡ Admins exempt ✅\n┃ ├╼⟡ Own group link allowed ✅\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if (action === "off") { db[chat].enabled = false; save(botId, db); return reply("❌ Antilink disabled. Warns kept."); }
    if (action === "allow") {
      const word = (args[1] || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
      if (!word) return reply("❌ Usage: .antilink allow youtube.com");
      if (db[chat].allowlist.includes(word)) return reply(`⚠️ ${word} already allowed.`);
      db[chat].allowlist.push(word); save(botId, db); return reply(`✅ Allowed: ${word}\nLinks with ${word} will NOT be deleted.`);
    }
    if (action === "unallow" || action === "disallow" || action === "removeallow") {
      const word = (args[1] || "").toLowerCase();
      db[chat].allowlist = db[chat].allowlist.filter(w => w !== word); save(botId, db); return reply(`❌ Removed from allowlist: ${word}`);
    }
    if (action === "allowlist" || action === "listallow") {
      const list = db[chat].allowlist;
      if (!list.length) return reply("📋 Allowlist is empty.\nUse: .antilink allow youtube.com");
      return reply(`📋 *ALLOWLIST*\n\n${list.map((w, i) => `${i + 1}. ${w}`).join("\n")}`);
    }
    if (action === "reset" || action === "resetwarn") {
      const warns = loadWarn(botId); let cleared = 0;
      for (const k of Object.keys(warns)) { if (k.startsWith(chat + "_")) { delete warns[k]; cleared++; } }
      saveWarn(botId, warns); return reply(`✅ Cleared ${cleared} warn(s).`);
    }
    if (action === "status") {
      const s = db[chat] || {};
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛡️ *ANTILINK*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${s.enabled ? "✅ ON" : "❌ OFF"}\n┃ ├╼⟡ Mode: ${(s.mode || "not selected").toUpperCase()}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Admin: ${youAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ Allowlist: ${(s.allowlist || []).length ? s.allowlist.join(", ") : "none"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .antilink on delete / warn / kick\n┃ ├╼⟡ .antilink off\n┃ ├╼⟡ .antilink allow youtube.com\n┃ ├╼⟡ .antilink allowlist\n┃ ├╼⟡ .antilink reset\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    return reply("❌ Use: .antilink on delete / warn / kick, off, status, allow, allowlist, reset");
  }
};
