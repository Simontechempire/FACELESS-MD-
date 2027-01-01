"use strict";
// FACELESS MD - MY BOYFRIEND - SHOW ONLY - FIXED V2
// .my boyfriend - Shows Real Name + Real Number + Real Pic
// FIX: Save to file, no clear on restart. Fix sender. Fix exact-match bug.

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const FILE = path.join(DB, "boyfriends.json");
const BF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// Load from file - NOT memory only
function loadBF() {
  try {
    if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {}
  // Fallback: if old code saved in global, migrate am
  return global.boyfriends || {};
}
function saveBF(data) {
  fs.mkdirSync(DB, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
  global.boyfriends = data;
}

function digits(v) { return String(v || "").split(":")[0].split("@")[0].replace(/\D/g, ""); }
function formatNum(jid) { return jid ? "+" + digits(jid) : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${digits(jid)}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); }

module.exports = {
  name: "myboyfriend",
  aliases: ["myboyfriend", "mybf", "boyfriend", "my boyfriend"],
  desc: "Show my boyfriend",
  category: "Fun",
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a?.sock) ({ sock, m, args = [], from, sender, reply } = a);
    else {
      sock = a; m = b;
      const ctx = c || {};
      args = ctx.args || [];
      from = ctx.from || m?.key?.remoteJid;
      sender = ctx.sender || m?.sender;
      reply = ctx.reply;
    }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    // ===== FIX SENDER: Use ctx.sender first, not participant only =====
    if (!sender) sender = m?.key?.participant || m?.sender || m?.key?.remoteJid || from;
    const ownerKey = digits(sender) + "@s.whatsapp.net";

    const bfs = loadBF();
    // Try both keys: full JID and digits, because old addboyfriend fit save either one
    const bf = bfs[ownerKey] || bfs[sender] || bfs[digits(sender)] || Object.values(bfs).find(x => digits(x?.owner) === digits(sender));

    if (!bf || !bf.jid) {
      return reply(
        `💙 No boyfriend yet.\n\n` +
        `Use: .addboyfriend @him\n` +
        `Or reply to his message with .addboyfriend`
      );
    }

    // ===== REAL NAME + REAL PIC - Try WhatsApp first, fallback to saved =====
    let realName = bf.realName || bf.name || "Unknown";
    let realPic = bf.realPic || BF_PFP;

    try {
      if (bf.jid) {
        const n = await sock.getName(bf.jid);
        if (n && n !== digits(bf.jid)) realName = n;
      }
    } catch {}
    // If getName fail, try onWhatsApp / profile name
    try {
      if (bf.jid && realName === (bf.realName || bf.name)) {
        const [res] = await sock.onWhatsApp(bf.jid);
        if (res?.notify) realName = res.notify;
      }
    } catch {}

    try {
      if (bf.jid) {
        const pic = await sock.profilePictureUrl(bf.jid, "image");
        if (pic) realPic = pic;
      }
    } catch {
      // Private pic / no pic - keep saved pic or default
      if (!bf.realPic) realPic = BF_PFP;
    }

    const days = daysSince(bf.since);
    const ownerNum = digits(sender);

    return sock.sendMessage(from, {
      image: { url: realPic },
      caption:
        `╭─〔 MY BOYFRIEND 💙 〕─⬢\n` +
        `┊ 👤 Real Name: ${realName}\n` +
        `┊ ✍️ Saved Name: ${bf.name || realName}\n` +
        `┊ 📞 Real Number: ${formatNum(bf.jid)}\n` +
        `┊ 🔗 Chat: ${waLink(bf.jid)}\n` +
        `┊ 🆔 Tag: @${digits(bf.jid)}\n` +
        `┊ 💌 Nickname: ${bf.nickname || "My Love"}\n` +
        `┊ 🎂 Age: ${bf.age || "—"}\n` +
        `┊ 📍 From: ${bf.from || "—"}\n` +
        `┊ 💍 Status: ${bf.status || "In a relationship"}\n` +
        `┊ 📅 Since: ${bf.since || "—"}\n` +
        `┊ ⏳ Days Together: ${days} days\n` +
        `┊ 💯 Love Meter: ${loveMeter(sender, bf.name || "")}%\n` +
        `┊ 📝 Bio: ${bf.bio || "—"}\n` +
        `┊\n` +
        `┊ Owner: @${ownerNum}\n` +
        `╰────────────────────⬢`,
      mentions: [sender, ...(bf.jid ? [bf.jid] : [])]
    }, { quoted: m });
  }
};
