"use strict";
// FACELESS MD - ADDBESTIE V3 - REAL NAME + REAL NUMBER + REAL PIC
// .addbestie @person | Nickname | Age | From | Since | Bio
// .my bestie - Shows REAL name + REAL number + REAL pic

const BESTIE_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.besties = global.besties || {};
const besties = global.besties;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function bestieMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); } // 70-99%

module.exports = {
  name: "addbestie",
  aliases: ["addbestie","addbest","mybestie","my bestie","removebestie","bestie","bestielist","bestiestatus","bestiepic"],
  desc: "Real bestie - real name + real number + real pic",
  category: "Fun",
  execute: async (a, b, c) => {
    let sock, m, from, reply;
    if (a?.sock) ({ sock, m, from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim();
    const lower = raw.toLowerCase();
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const isMy = [".my bestie",".mybestie",".my best",".bestie"].includes(lower);
    const isAdd = lower.startsWith(".addbestie") || lower.startsWith(".addbest");
    const isRemove = lower === ".removebestie";
    const isList = lower === ".bestielist";
    const isStatus = lower === ".bestiestatus";
    const isPic = lower === ".bestiepic";

    async function getRealInfo(jid) {
      let realName = null, realPic = BESTIE_PFP;
      try { realName = await sock.getName(jid); } catch {}
      try { realPic = await sock.profilePictureUrl(jid, "image"); } catch {}
      if (!realName || realName === jid.split("@")[0]) {
        try { const ct = await sock.getContactById?.(jid); if (ct?.notify) realName = ct.notify; } catch {}
      }
      return { realName: realName || jid.split("@")[0], realPic };
    }

    if (isMy) {
      const bf = besties[sender];
      if (!bf) return reply("No bestie yet. .addbestie @person | Nickname | Age");
      const real = bf.jid ? await getRealInfo(bf.jid) : { realName: bf.name, realPic: BESTIE_PFP };
      const days = daysSince(bf.since);
      const meter = bestieMeter(sender, bf.name);
      const level = days < 30 ? "💛 New Bestie" : days < 180 ? "🧡 Close Bestie" : days < 365 ? "❤️ Day One" : "💎 Ride or Die";
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 MY BESTIE 💛 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ ✍️ Saved Name: ${bf.name}\n┊ 📞 Real Number: ${formatNum(bf.jid)}\n┊ 🔗 Chat: ${waLink(bf.jid)}\n┊ 🆔 Tag: @${bf.jid ? bf.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 📍 From: ${bf.from}\n┊ 💛 Status: ${bf.status}\n┊ 🏆 Level: ${level}\n┊ 📅 Besties Since: ${bf.since}\n┊ ⏳ Days Together: ${days} days\n┊ 💯 Bestie Meter: ${meter}%\n┊ 📝 Bio: ${bf.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
        mentions: [sender, ...(bf.jid ? [bf.jid] : [])]
      }, { quoted: m });
    }

    if (isPic) {
      const bf = besties[sender]; if (!bf?.jid) return reply("No bestie pic. Tag them when adding.");
      const real = await getRealInfo(bf.jid);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 BESTIE PIC 💛 〕─⬢\n┊ ${real.realName} - ${formatNum(bf.jid)}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const bf = besties[sender]; if (!bf) return reply("No bestie yet.");
      return reply(`╭─〔 BESTIE STATUS 💛 〕─⬢\n┊ ${bf.name} (${formatNum(bf.jid)})\n┊ Bestie: ${bestieMeter(sender, bf.name)}%\n┊ Days: ${daysSince(bf.since)} | Chat: ${waLink(bf.jid)}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(besties); if (!all.length) return reply("No besties yet.");
      const lines = all.map(([o, bf], i) => `${i + 1}. ${bf.realName || bf.name} - ${formatNum(bf.jid)} - Owner: @${o.split("@")[0]}`).join("\n┊ ");
      return sock.sendMessage(from, { text: `╭─〔 ALL BESTIES 💛 〕─⬢\n┊ ${lines}\n╰────────────────────⬢`, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (besties[sender]) { delete besties[sender]; return reply("Bestie removed."); } return reply("No bestie saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addbestie/i, "").replace(/^\.addbest/i, "").trim();
      if (!after && !mentioned[0]) return reply(`╭─〔 ADD BESTIE 💛 〕─⬢\n┊ .addbestie @person | Nickname | Age | From | Since | Bio\n┊ Example: .addbestie @Tobi | My Day One | 21 | Lagos | 2023-01-01 | My ride or die\n╰────────────────────⬢`);
      const bfJid = mentioned[0] || null;
      if (!bfJid) return reply("❌ You must TAG them to get real number + real name. Example: .addbestie @Tobi");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(bfJid);
      besties[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
        realPic: real.realPic,
        jid: bfJid,
        nickname: parts[1] || "My Bestie",
        age: parts[2] || "Not set",
        from: parts[3] || "Not set",
        since: parts[4] || new Date().toISOString().split("T")[0],
        bio: parts[5] || "My ride or die",
        status: "Bestie Forever 💛",
        date: new Date().toLocaleDateString(),
        addedBy: sender
      };
      const bf = besties[sender];
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 BESTIE ADDED 💛 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: ${formatNum(bfJid)}\n┊ 🔗 Chat: ${waLink(bfJid)}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 💯 Bestie: ${bestieMeter(sender, bf.name)}%\n┊\n┊ View: .my bestie | Pic: .bestiepic\n╰────────────────────⬢`,
        mentions: [bfJid, sender]
      }, { quoted: m });
    }
  }
};
