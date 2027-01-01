"use strict";
// FACELESS MD - COUPLE - SHOW ONLY + SET
// .couple - Show your couple
// .couple @partner - Set your couple
// .couple off - Remove couple
// Works with girlfriends.json + boyfriends.json + couples.json

const fs = require("fs");
const path = require("path");

const DB = path.join(process.cwd(), "database");
const COUPLE_FILE = path.join(DB, "couples.json");
const GF_FILE = path.join(DB, "girlfriends.json");
const BF_FILE = path.join(DB, "boyfriends.json");
const DEFAULT_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

function digits(v) { return String(v || "").split(":")[0].split("@")[0].replace(/\D/g, ""); }
function loadJSON(f, fb) { try { if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8")); } catch {} return fb; }
function saveJSON(f, d) { fs.mkdirSync(DB, { recursive: true }); fs.writeFileSync(f, JSON.stringify(d, null, 2)); }
function formatNum(jid) { return jid ? "+" + digits(jid) : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${digits(jid)}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); }

function getContext(m) {
  const msg = m?.message || {};
  for (const t of ["extendedTextMessage", "imageMessage", "videoMessage", "documentMessage", "stickerMessage", "audioMessage"]) {
    if (msg[t]?.contextInfo) return msg[t].contextInfo;
  }
  return {};
}

async function getRealName(sock, jid, fallback) {
  let name = fallback || "Unknown";
  try {
    const n = await sock.getName(jid);
    if (n && n !== digits(jid)) name = n;
  } catch {}
  try {
    if (name === fallback) {
      const [res] = await sock.onWhatsApp(jid);
      if (res?.notify) name = res.notify;
    }
  } catch {}
  return name;
}
async function getRealPic(sock, jid, fallback) {
  try {
    const pic = await sock.profilePictureUrl(jid, "image");
    if (pic) return pic;
  } catch {}
  return fallback || DEFAULT_PFP;
}

module.exports = {
  name: "couple",
  aliases: ["couple", "mycouple", "mycp", "lovecouple"],
  desc: "Show / Set your couple",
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
    if (!sender) sender = m?.key?.participant || m?.sender || m?.key?.remoteJid || from;
    const ownerKey = digits(sender) + "@s.whatsapp.net";
    const couples = loadJSON(COUPLE_FILE, {});

    const arg = args.join(" ").trim().toLowerCase();

    // ===== .couple off =====
    if (arg === "off" || arg === "remove" || arg === "delete") {
      delete couples[ownerKey];
      delete couples[sender];
      delete couples[digits(sender)];
      saveJSON(COUPLE_FILE, couples);
      return reply(`💔 Couple removed.\n\nSet new one: .couple @partner`);
    }

    // ===== .couple @partner - SET =====
    const ctxInfo = getContext(m);
    let targetJid = null;
    if (ctxInfo.mentionedJid?.length) targetJid = ctxInfo.mentionedJid[0];
    else if (ctxInfo.participant) targetJid = ctxInfo.participant;
    else if (ctxInfo.participantAlt) targetJid = ctxInfo.participantAlt;
    else if (args[0]) {
      const n = digits(args[0]);
      if (n.length >= 7 && n.length <= 15) targetJid = `${n}@s.whatsapp.net`;
    }

    if (targetJid) {
      const partnerNum = digits(targetJid);
      if (partnerNum === digits(sender)) return reply(`❌ You cannot couple yourself. Tag your partner.`);
      const partnerName = await getRealName(sock, targetJid, "Partner");
      const myName = await getRealName(sock, sender, "Me");
      const since = new Date().toISOString().slice(0, 10);
      couples[ownerKey] = {
        owner: ownerKey, ownerName: myName,
        partnerJid: `${partnerNum}@s.whatsapp.net`, partnerName,
        since, at: Date.now()
      };
      saveJSON(COUPLE_FILE, couples);
      // Also save to global so other commands fit see am
      global.couples = couples;
      return reply(
        `💑 *COUPLE SET!*\n\n` +
        `👤 You: ${myName} (@${digits(sender)})\n` +
        `💖 Partner: ${partnerName} (@${partnerNum})\n` +
        `📅 Since: ${since}\n` +
        `💯 Love Meter: ${loveMeter(sender, partnerNum)}%\n\n` +
        `View am: .couple`
      );
    }

    // ===== .couple - SHOW =====
    // 1. Check couples.json first
    let couple = couples[ownerKey] || couples[sender] || couples[digits(sender)] || Object.values(couples).find(x => digits(x?.owner) === digits(sender));

    // 2. Fallback: If no couple set, check girlfriend / boyfriend files
    if (!couple) {
      const gfs = loadJSON(GF_FILE, {});
      const bfs = loadJSON(BF_FILE, {});
      const gf = gfs[ownerKey] || gfs[sender] || gfs[digits(sender)] || Object.values(gfs).find(x => digits(x?.owner) === digits(sender));
      const bf = bfs[ownerKey] || bfs[sender] || bfs[digits(sender)] || Object.values(bfs).find(x => digits(x?.owner) === digits(sender));
      const partner = gf || bf;
      if (partner?.jid) {
        couple = {
          owner: ownerKey,
          partnerJid: partner.jid,
          partnerName: partner.realName || partner.name,
          since: partner.since || "",
          nickname: partner.nickname || "",
        };
      }
    }

    if (!couple || !couple.partnerJid) {
      return reply(
        `💔 No couple yet.\n\n` +
        `Set am:\n.couple @partner\n` +
        `Or reply to partner message with .couple\n\n` +
        `Or use:\n.addgirlfriend @her\n.addboyfriend @him`
      );
    }

    const myName = await getRealName(sock, sender, "Me");
    const partnerName = await getRealName(sock, couple.partnerJid, couple.partnerName || "Partner");
    const myPic = await getRealPic(sock, sender, DEFAULT_PFP);
    const partnerPic = await getRealPic(sock, couple.partnerJid, DEFAULT_PFP);
    const days = daysSince(couple.since);
    const meter = loveMeter(sender, couple.partnerJid);

    // Send partner pic as main, with both names - like girlfriend / boyfriend style
    return sock.sendMessage(from, {
      image: { url: partnerPic },
      caption:
        `╭─〔 COUPLE 💑 〕─⬢\n` +
        `┊ 👤 You: ${myName}\n` +
        `┊ 📞 Your Number: ${formatNum(sender)}\n` +
        `┊ 💖 Partner: ${partnerName}\n` +
        `┊ 📞 Partner Number: ${formatNum(couple.partnerJid)}\n` +
        `┊ 🔗 Chat Partner: ${waLink(couple.partnerJid)}\n` +
        `┊ 🆔 Tag: @${digits(couple.partnerJid)}\n` +
        `┊ 💌 Nickname: ${couple.nickname || "My Love"}\n` +
        `┊ 📅 Since: ${couple.since || "—"}\n` +
        `┊ ⏳ Days Together: ${days} days\n` +
        `┊ 💯 Love Meter: ${meter}%\n` +
        `┊ ${meter >= 90 ? "🔥 Perfect Match! You two na fire!" : meter >= 80 ? "💖 Strong Love! Keep am like that." : "💛 Sweet Couple!"}\n` +
        `┊\n` +
        `┊ Owner: @${digits(sender)}\n` +
        `╰────────────────────⬢`,
      mentions: [sender, couple.partnerJid]
    }, { quoted: m });
  }
};
