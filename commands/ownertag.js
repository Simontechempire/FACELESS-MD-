"use strict";
// Commands/ownertag.js - FACELESS MD - OWNER TAG - FIXED V2
// .ownertag @user / reply to user
// .ownertag off - remove
// .ownertag - show current owner
// NOTE: Real Purple "Owner" tag na WhatsApp app only, for Group Creator.
// Bot cannot set am via API. This code save Owner + promote to Admin + show as OWNER in bot.

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const FILE = path.join(DB, "ownertag.json");

function digits(v) { return String(v || "").split(":")[0].split("@")[0].replace(/\D/g, ""); }
function readJSON(f, fb) { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return fb; } }
function writeJSON(f, d) { fs.mkdirSync(DB, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function getAll() { return readJSON(FILE, {}); }
function getOwnerTag(chatId) { return getAll()[chatId] || null; }
function isGroupOwner(chatId, sender) {
  const o = getOwnerTag(chatId);
  if (!o) return false;
  return digits(o.jid) === digits(sender);
}

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}
function getTarget(ctx, args, m, sender) {
  // 1. Mention
  if (ctx.mentionedJid?.length) return ctx.mentionedJid[0];
  // 2. Reply
  if (ctx.participant) return ctx.participant;
  if (ctx.participantAlt) return ctx.participantAlt;
  // 3. Number in args
  if (args[0]) {
    const n = digits(args[0]);
    if (n.length >= 7 && n.length <= 15) return `${n}@s.whatsapp.net`;
  }
  // 4. If no target, use sender (you)
  return sender;
}

module.exports = {
  name: "ownertag",
  aliases: ["ownertag", "setowner", "owner"],
  desc: "Set Owner tag - Purple, higher than Admin",
  category: "Group",
  ownerOnly: false,
  getOwnerTag, isGroupOwner,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply, isOwner;
    if (a?.sock) ({ sock, m, args = [], from, sender, reply, isOwner } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply;
      isOwner = ctx.isOwner;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const chatId = from;
    const arg = args.join(" ").trim();

    if (!chatId.endsWith("@g.us")) {
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Group command only.\n┊ Run inside the group.\n┊ .ownertag @user\n╰────────────────────⬢`);
    }

    // ===== OFF =====
    if (/^off$/i.test(arg)) {
      const all = getAll();
      delete all[chatId];
      writeJSON(FILE, all);
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Owner tag cleared.\n┊ .ownertag @user — set again\n╰────────────────────⬢`);
    }

    // ===== SHOW CURRENT (no args) =====
    // If no mention/reply/number, show current owner, don't just set sender
    const ctxInfo = getContext(m);
    const hasTarget = ctxInfo.mentionedJid?.length || ctxInfo.participant || (args[0] && digits(args[0]).length >= 7);
    if (!hasTarget && !/^set$/i.test(arg)) {
      const cur = getOwnerTag(chatId);
      if (cur) {
        return reply(
          `╭─〔 OWNER TAG 〕─⬢\n` +
          `┊ 👑 OWNER: @${digits(cur.jid)}\n` +
          `┊ Colour: Purple\n` +
          `┊ Rank: Owner - Higher than Admin\n` +
          `┊ Admin = Gold\n` +
          `┊ Owner = Purple 👑\n` +
          `┊ To change: .ownertag @newuser\n` +
          `┊ To remove: .ownertag off\n` +
          `╰────────────────────⬢`
        );
      }
      // No owner yet, fall through to set sender as owner
    }

    // ===== ONLY GROUP ADMIN / GROUP CREATOR / PAIRED OWNER FIT SET =====
    let meta = null;
    let senderIsAdmin = false;
    let senderIsCreator = false;
    try {
      meta = await sock.groupMetadata(chatId);
      const p = (meta.participants || []).find(x => digits(x.id) === digits(sender) || digits(x.lid) === digits(sender));
      if (p?.admin === "admin" || p?.admin === "superadmin") senderIsAdmin = true;
      if (p?.admin === "superadmin") senderIsCreator = true;
      // Group creator check via owner field
      if (meta.owner && digits(meta.owner) === digits(sender)) senderIsCreator = true;
    } catch {}
    if (!senderIsAdmin && !senderIsCreator && !isOwner) {
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Only Group Admin / Creator fit set Owner tag.\n╰────────────────────⬢`);
    }

    // ===== TARGET =====
    const targetJid = getTarget(ctxInfo, args, m, sender);
    const targetNum = digits(targetJid);
    if (targetNum.length < 7) {
      return reply(`╭─〔 OWNER TAG 〕─⬢\n┊ Usage: .ownertag @user\n┊ Or reply to user message with .ownertag\n╰────────────────────⬢`);
    }

    // ===== SAVE - THIS IS THE FIX, BEFORE E NO SAVE AT ALL =====
    const all = getAll();
    all[chatId] = { jid: `${targetNum}@s.whatsapp.net`, number: targetNum, label: "Owner", setBy: digits(sender), at: Date.now() };
    writeJSON(FILE, all);

    // ===== PROMOTE TO ADMIN - So e get real power =====
    let promoted = false;
    let botIsAdmin = false;
    try {
      const me = (meta.participants || []).find(x => [digits(x.id), digits(x.lid)].includes(digits(sock.user?.id)) || [digits(x.id), digits(x.lid)].includes(digits(sock.user?.lid)));
      botIsAdmin = !!me?.admin;
      if (botIsAdmin) {
        // Check if target already admin
        const tp = (meta.participants || []).find(x => digits(x.id) === targetNum || digits(x.lid) === targetNum);
        if (!tp?.admin) {
          await sock.groupParticipantsUpdate(chatId, [`${targetNum}@s.whatsapp.net`], "promote");
          promoted = true;
        } else promoted = true; // already admin
      }
    } catch (e) { console.log("[OWNERTAG PROMOTE FAIL]", e.message); }

    return reply(
      `╭─〔 OWNER TAG 〕─⬢\n` +
      `┊ ✅ Owner Tag Added\n` +
      `┊ 👑 OWNER: @${targetNum}\n` +
      `┊ Colour: Purple\n` +
      `┊ Rank: Owner - Higher than Admin\n` +
      `┊ Admin = Gold\n` +
      `┊ Owner = Purple 👑\n` +
      `┊ Promoted to Admin: ${promoted ? "YES ✅" : botIsAdmin ? "FAILED" : "NO - Make bot admin first"}\n` +
      `┊ Saved: YES - No go clear on restart\n` +
      `┊\n` +
      `┊ ⚠️ Real Purple tag in WhatsApp app:\n` +
      `┊ Only Group Creator go see Purple "Owner" under im name.\n` +
      `┊ Bot tag go show for bot commands.\n` +
      `┊ To set real WhatsApp tag: Group > Member > Member Tag\n` +
      `┊ .ownertag off — remove\n` +
      `╰────────────────────⬢`,
      // Mentions - so @ go work
      { mentions: [`${targetNum}@s.whatsapp.net`] }
    );
  }
};
