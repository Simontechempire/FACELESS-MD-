"use strict";
// FACELESS MD - MY GIRLFRIEND - SHOW ONLY - FIXED V2
// .my girlfriend - Shows Real Name + Real Number + Real Pic
// FIX: Save to file, no clear on restart. Fix sender. Fix exact-match bug.

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const FILE = path.join(DB, "girlfriends.json");
const GF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// Load from file - NOT memory only
function loadGF() {
  try {
    if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch {}
  // Fallback: if old code saved in global, migrate am
  return global.girlfriends || {};
}
function saveGF(data) {
  fs.mkdirSync(DB, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
  global.girlfriends = data;
}

function digits(v) { return String(v || "").split(":")[0].split("@")[0].replace(/\D/g, ""); }
function formatNum(jid) { return jid ? "+" + digits(jid) : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${digits(jid)}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); }

module.exports = {
  name: "mygirlfriend",
  aliases: ["mygirlfriend", "mygf", "girlfriend", "my girlfriend"],
  desc: "Show my girlfriend",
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
    // In DM: sender = remoteJid. In GC: sender = participant.
    if (!sender) sender = m?.key?.participant || m?.sender || m?.key?.remoteJid || from;
    const ownerKey = digits(sender) + "@s.whatsapp.net";

    const gfs = loadGF();
    // Try both keys: full JID and digits, because old addgirlfriend fit save either one
    const gf = gfs[ownerKey] || gfs[sender] || gfs[digits(sender)] || Object.values(gfs).find(x => digits(x?.owner) === digits(sender));

    if (!gf || !gf.jid) {
      return reply(
        `💔 No girlfriend yet.\n\n` +
        `Use: .addgirlfriend @her\n` +
        `Or reply to her message with .addgirlfriend`
      );
    }

    // ===== REAL NAME + REAL PIC - Try WhatsApp first, fallback to saved =====
    let realName = gf.realName || gf.name || "Unknown";
    let realPic = gf.realPic || GF_PFP;

    try {
      if (gf.jid) {
        const n = await sock.getName(gf.jid);
        if (n && n !== digits(gf.jid)) realName = n;
      }
    } catch {}
    // If getName fail, try onWhatsApp / profile name from contact
    try {
      if (gf.jid && realName === (gf.realName || gf.name)) {
        const [res] = await sock.onWhatsApp(gf.jid);
        if (res?.notify) realName = res.notify;
      }
    } catch {}

    try {
      if (gf.jid) {
        const pic = await sock.profilePictureUrl(gf.jid, "image");
        if (pic) realPic = pic;
      }
    } catch {
      // Private pic / no pic - keep saved pic or default
      if (!gf.realPic) realPic = GF_PFP;
    }

    const days = daysSince(gf.since);
    const ownerNum = digits(sender);

    return sock.sendMessage(from, {
      image: { url: realPic },
      caption:
        `╭─〔 MY GIRLFRIEND 💖 〕─⬢\n` +
        `┊ 👤 Real Name: ${realName}\n` +
        `┊ ✍️ Saved Name: ${gf.name || realName}\n` +
        `┊ 📞 Real Number: ${formatNum(gf.jid)}\n` +
        `┊ 🔗 Chat: ${waLink(gf.jid)}\n` +
        `┊ 🆔 Tag: @${digits(gf.jid)}\n` +
        `┊ 💌 Nickname: ${gf.nickname || "My Love"}\n` +
        `┊ 🎂 Age: ${gf.age || "—"}\n` +
        `┊ 📍 From: ${gf.from || "—"}\n` +
        `┊ 💍 Status: ${gf.status || "In a relationship"}\n` +
        `┊ 📅 Since: ${gf.since || "—"}\n` +
        `┊ ⏳ Days Together: ${days} days\n` +
        `┊ 💯 Love Meter: ${loveMeter(sender, gf.name || "")}%\n` +
        `┊ 📝 Bio: ${gf.bio || "—"}\n` +
        `┊\n` +
        `┊ Owner: @${ownerNum}\n` +
        `╰────────────────────⬢`,
      mentions: [sender, ...(gf.jid ? [gf.jid] : [])]
    }, { quoted: m });
  }
};
