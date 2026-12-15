const fs = require("fs");
const path = require("path");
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
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function isPairedOwner(sock, senderIds) {
  if (!sock?.user) return false;
  return senderIds.has(digits(sock.user.id)) || (digits(sock.user.lid) && senderIds.has(digits(sock.user.lid)));
}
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
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const pid of pIds) if (pid) admins.add(pid);
        for (const pid of pIds) if (pid && botIds.has(pid)) botAdmin = true;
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
function dbFile(botNumber, name) { return path.join("./database", `${name}_${digits(botNumber)}.json`); }
function loadDb(botNumber, name) {
  try { const f = dbFile(botNumber, name); if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  return {};
}
function saveDb(botNumber, name, db) {
  fs.mkdirSync("./database", { recursive: true });
  fs.writeFileSync(dbFile(botNumber, name), JSON.stringify(db, null, 2));
}
function getTarget(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo || {};
  if (ctx.participant) return digits(ctx.participant);
  if (ctx.participantAlt) return digits(ctx.participantAlt);
  if (ctx.mentionedJid?.length) return digits(ctx.mentionedJid[0]);
  for (const a of args) {
    if (/^\d+(s|m|h|d)$/i.test(a)) continue;
    if (["warn", "unwarn", "warnlist", "kick", "delete", "on", "off", "list"].includes(a.toLowerCase())) continue;
    const d = digits(a);
    if (d.length >= 7) return d;
  }
  return null;
}
function getRealJid(metadata, targetDigits) {
  const p = metadata?.participants?.find(x => getAllParticipantIds(x).has(targetDigits));
  return p?.id || (targetDigits + "@s.whatsapp.net");
}

// ===== ENGINE - Auto delete + Warn 3 + Mute Kick =====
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
          const senderIds = getSenderIds(m, sender);
          const me = [...senderIds][0] || digits(sender);
          const botNumber = digits(sock.user?.id);
          // Check mute by ANY ID
          const muteDb = loadDb(botNumber, "mute");
          const muted = muteDb[from] || {};
          let entry = null; let entryKey = null;
          for (const id of senderIds) if (muted[id]) { entry = muted[id]; entryKey = id; break; }
          if (!entry) continue;
          if (entry.expires && Date.now() > entry.expires) {
            delete muted[entryKey]; muteDb[from] = muted; saveDb(botNumber, "mute", muteDb);
            continue;
          }
          const { admins, metadata } = await getAdmins(sock, from);
          if ([...senderIds].some(id => admins.has(id))) continue;
          if (isMainOwner(senderIds, { mainOwner: [] }) || isPairedOwner(sock, senderIds)) continue;

          // FEATURE 8: MUTE DELETE - if OFF, no delete, just count
          const settings = loadDb(botNumber, "mute_settings")[from] || { delete: true, kick: false };
          const shouldDelete = settings.delete !== false; // Default ON
          if (shouldDelete) {
            try { await sock.sendMessage(from, { delete: m.key }); } catch (e) { console.log(`[MUTE-DELETE-FAIL] ${e.message}`); }
          }

          // FEATURE 7: MUTE KICK - if muted person still dey talk 3 times, auto kick
          if (settings.kick === true) {
            const countKey = `viol_${entryKey}`;
            const violDb = loadDb(botNumber, "mute_viol");
            if (!violDb[from]) violDb[from] = {};
            violDb[from][countKey] = (violDb[from][countKey] || 0) + 1;
            saveDb(botNumber, "mute_viol", violDb);
            const viol = violDb[from][countKey];
            if (viol >= 3) {
              try {
                const realJid = getRealJid(metadata, entryKey);
                await sock.groupParticipantsUpdate(from, [realJid], "remove");
                await sock.sendMessage(from, { text: `👢 @${entryKey} kicked - spoke 3 times while muted (Mute Kick ON).`, mentions: [realJid] });
                delete muted[entryKey]; muteDb[from] = muted; saveDb(botNumber, "mute", muteDb);
                delete violDb[from][countKey]; saveDb(botNumber, "mute_viol", violDb);
              } catch (e) { console.log("[MUTE-KICK FAIL]", e.message); }
            } else {
              await sock.sendMessage(from, { text: `🔇 @${me} you are muted! Warning ${viol}/3 - If you talk again, you go be kicked (Mute Kick ON).`, mentions: [getRealJid(metadata, me)] }).catch(() => {});
            }
          } else {
            // Normal muted warning - no kick, just delete + tell once
            await sock.sendMessage(from, { text: `🔇 @${me} you are muted. Your message was deleted.`, mentions: [getRealJid(metadata, me)] }).catch(() => {});
          }
        } catch {}
      }
    } catch {}
  });
  console.log(`✅ MUTE ENGINE ATTACHED - delete + warn3 + kick`);
}

module.exports = {
  name: "mute",
  aliases: ["mutemember", "silence"],
  desc: "Mute system - 8 features: mute, unmute, list, warn3, unwarn, warnlist, mute kick, mute delete",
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
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.");
    const { admins, botAdmin, metadata } = await getAdmins(sock, chat);
    const senderIds = getSenderIds(m, sender);
    const me = [...senderIds][0] || digits(sender);
    const isAdmin = [...senderIds].some(id => admins.has(id));
    const canMute = isAdmin || isAnyOwner(sock, m, sender, config);
    if (!canMute) return reply("⛔ Only group admins and bot owners can use mute.");
    if (!botAdmin) return reply("❌ I need to be *group admin* to mute. Make me admin first.");
    const botNumber = digits(sock.user?.id);
    const sub = (args[0] || "").toLowerCase();

    // ===== HELP =====
    if (!args.length || sub === "help" || sub === "list" && args.length === 1 && false) {
      return reply(`🔇 *MUTE - 8 FEATURES*\n\n1. .mute @user [10m] - Mute (delete msgs)\n2. .unmute @user - Unmute\n3. .mutelist - See muted\n4. .mute warn @user - Warn (3 warns = auto mute 1h)\n5. .mute unwarn @user - Remove warn\n6. .mute warnlist - See warns\n7. .mute kick on/off - Muted person talk 3x = auto kick\n8. .mute delete on/off - Delete muted msgs ON/OFF\n\nEx: .mute @user 1h Spam\n.mute warn @user No spam`);
    }
    // ===== 3. MUTELIST =====
    if (sub === "mutelist" || sub === "list") {
      const db = loadDb(botNumber, "mute");
      const muted = db[chat] || {};
      const keys = Object.keys(muted);
      if (!keys.length) return reply("✅ Nobody muted for this group.");
      let msg = `🔇 *MUTED LIST - ${keys.length}*\n\n`;
      for (const k of keys) {
        const e = muted[k];
        const left = e.expires ? ` • Expires in ${Math.max(0, Math.ceil((e.expires - Date.now()) / 60000))}m` : " • Permanent";
        msg += `• @${k} - ${e.reason || ""}${left}\n`;
      }
      return sock.sendMessage(chat, { text: msg, mentions: keys.map(k => getRealJid(metadata, k)) }, { quoted: m });
    }
    // ===== 6. WARNLIST =====
    if (sub === "warnlist") {
      const db = loadDb(botNumber, "mute_warn");
      const warns = db[chat] || {};
      const keys = Object.keys(warns);
      if (!keys.length) return reply("✅ Nobody get warn.");
      let msg = `⚠️ *WARN LIST*\n\n`;
      for (const k of keys) msg += `• @${k} - ${warns[k].count}/3 warns - Last: ${warns[k].reason || ""}\n`;
      return sock.sendMessage(chat, { text: msg, mentions: keys.map(k => getRealJid(metadata, k)) }, { quoted: m });
    }
    // ===== 7. MUTE KICK ON/OFF =====
    if (sub === "kick") {
      const val = (args[1] || "").toLowerCase();
      if (!["on", "off"].includes(val)) return reply("Usage: .mute kick on / .mute kick off\nIf ON: muted person talk 3 times = auto kick.");
      const sDb = loadDb(botNumber, "mute_settings");
      if (!sDb[chat]) sDb[chat] = { delete: true, kick: false };
      sDb[chat].kick = val === "on";
      saveDb(botNumber, "mute_settings", sDb);
      return reply(`✅ Mute Kick ${val.toUpperCase()} for this group.\n${val === "on" ? "Muted person talk 3x = auto kick 👢" : "Muted person go only get deleted, no kick."}`);
    }
    // ===== 8. MUTE DELETE ON/OFF =====
    if (sub === "delete") {
      const val = (args[1] || "").toLowerCase();
      if (!["on", "off"].includes(val)) return reply("Usage: .mute delete on / .mute delete off\nIf OFF: muted person message no go delete, but e still muted.");
      const sDb = loadDb(botNumber, "mute_settings");
      if (!sDb[chat]) sDb[chat] = { delete: true, kick: false };
      sDb[chat].delete = val === "on";
      saveDb(botNumber, "mute_settings", sDb);
      return reply(`✅ Mute Delete ${val.toUpperCase()} for this group.\n${val === "on" ? "Muted person message go delete automatically 🗑️" : "Muted person message no go delete."}`);
    }
    // ===== 4. WARN - 3 warns = auto mute =====
    if (sub === "warn") {
      const target = getTarget(m, args.slice(1));
      if (!target) return reply("Usage: .mute warn @user [reason]");
      if (admins.has(target) && !isMainOwner(senderIds, config)) return reply("⛔ Cannot warn admin. Only Main Owner can warn admin.");
      const reason = args.slice(1).filter(a => digits(a) !== target && !a.includes("@")).join(" ") || "No reason";
      const wDb = loadDb(botNumber, "mute_warn");
      if (!wDb[chat]) wDb[chat] = {};
      if (!wDb[chat][target]) wDb[chat][target] = { count: 0, reason: "" };
      wDb[chat][target].count += 1;
      wDb[chat][target].reason = reason;
      saveDb(botNumber, "mute_warn", wDb);
      const count = wDb[chat][target].count;
      if (count >= 3) {
        // Auto mute 1h
        const mDb = loadDb(botNumber, "mute");
        if (!mDb[chat]) mDb[chat] = {};
        mDb[chat][target] = { mutedBy: me, reason: "3 warns = auto mute", mutedAt: Date.now(), expires: Date.now() + 60 * 60 * 1000, duration: "1h" };
        saveDb(botNumber, "mute", mDb);
        // Reset warns after auto mute
        delete wDb[chat][target]; saveDb(botNumber, "mute_warn", wDb);
        return sock.sendMessage(chat, { text: `⚠️ @${target} get 3rd warn!\n🚨 Auto muted for 1 hour.\nReason: ${reason}`, mentions: [getRealJid(metadata, target)] }, { quoted: m });
      }
      return sock.sendMessage(chat, { text: `⚠️ Warn ${count}/3 for @${target}\nReason: ${reason}\n${count === 2 ? "One more warn = auto mute 1h!" : ""}`, mentions: [getRealJid(metadata, target)] }, { quoted: m });
    }
    // ===== 5. UNWARN =====
    if (sub === "unwarn") {
      const target = getTarget(m, args.slice(1));
      if (!target) return reply("Usage: .mute unwarn @user");
      const wDb = loadDb(botNumber, "mute_warn");
      if (!wDb[chat]?.[target]) return reply(`✅ @${target} no get warn.`);
      delete wDb[chat][target]; saveDb(botNumber, "mute_warn", wDb);
      return reply(`✅ Warns cleared for @${target}.`);
    }
    // ===== 2. UNMUTE - handled by separate unmute.js too, but keep here =====
    if (sub === "unmute") {
      const target = getTarget(m, args.slice(1));
      if (!target) return reply("Usage: .mute unmute @user");
      const mDb = loadDb(botNumber, "mute");
      if (!mDb[chat]?.[target]) return reply(`✅ @${target} no dey muted.`);
      delete mDb[chat][target]; saveDb(botNumber, "mute", mDb);
      return reply(`🔊 @${target} unmuted.`);
    }
    // ===== 1. MUTE =====
    // If sub is "mute" itself? .mute @user - sub na @user, so treat as mute
    // If user type ".mute warn" we don handle above, else mute
    let target = null;
    if (sub.startsWith("@") || /^\d+$/.test(sub) || sub === "mute") target = getTarget(m, args);
    else if (!["warn", "unwarn", "warnlist", "kick", "delete", "mutelist", "list", "unmute", "help"].includes(sub)) target = getTarget(m, args);
    // For .mute @user, args[0] na @user, getTarget go find am
    if (!target) target = getTarget(m, args);
    if (!target || target.length < 7) return reply(`Usage: .mute @user [10m] [reason]\n.mute warn @user\n.mute kick on\n.mute delete on`);
    let durationStr = ""; let durationMs = 0;
    for (const a of args) { if (/^\d+(s|m|h|d)$/i.test(a)) { durationStr = a; durationMs = parseDuration(a); break; } }
    const reason = args.filter(a => !/^\d+(s|m|h|d)$/i.test(a) && digits(a) !== target && !a.includes("@")).join(" ") || "No reason";
    const targetIsMain = [...(config?.mainOwner || []), process.env.MAIN_OWNER || ""].map(digits).includes(target);
    if (targetIsMain) return reply("❌ Cannot mute Main Owner.");
    if (target === digits(sock.user?.id)) return reply("❌ Cannot mute bot.");
    if (admins.has(target) && !isMainOwner(senderIds, config)) return reply("⛔ Cannot mute another admin. Only Main Owner can mute admins.");
    const db = loadDb(botNumber, "mute");
    if (!db[chat]) db[chat] = {};
    db[chat][target] = { mutedBy: me, reason, mutedAt: Date.now(), expires: durationMs ? Date.now() + durationMs : 0, duration: durationStr || "permanent" };
    saveDb(botNumber, "mute", db);
    if (durationMs > 0) {
      setTimeout(async () => {
        try {
          let cur = loadDb(botNumber, "mute");
          if (cur[chat]?.[target]) { delete cur[chat][target]; saveDb(botNumber, "mute", cur); await sock.sendMessage(chat, { text: `🔊 @${target} auto-unmuted after ${durationStr}.`, mentions: [getRealJid(metadata, target)] }); }
        } catch {}
      }, durationMs);
    }
    return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTED*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n┃✧ *${metadata?.subject || "Group"}*\n┃ ╼⟡ User: @${target}\n┃ ├╼⟡ Duration: ${durationStr || "Permanent"}\n┃ ├╼⟡ Reason: ${reason}\n┃ ├╼⟡ Muted by: @${me}\n┃ ├╼⟡ Their messages will be deleted\n┗━━━━━━━━━━━━━━━━━❍`);
  }
};
