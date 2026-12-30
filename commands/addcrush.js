"use strict";
// FACELESS MD - ADDCRUSH V3 - REAL NAME + REAL NUMBER + REAL PIC
// .addcrush @person | Nickname | Age | From | Since | Bio
// .my crush - Shows REAL name + REAL number + REAL pic

const CRUSH_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.crushes = global.crushes || {};
const crushes = global.crushes;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function crushMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 60 + (s % 40); } // 60-99%

module.exports = {
  name: "addcrush",
  aliases: ["addcrush","addcr","mycrush","my crush","removecrush","crush","crushlist","crushstatus","crushpic"],
  desc: "Real crush - real name + real number + real pic",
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
    const isMy = [".my crush",".mycrush",".my cr",".crush"].includes(lower);
    const isAdd = lower.startsWith(".addcrush") || lower.startsWith(".addcr");
    const isRemove = lower === ".removecrush";
    const isList = lower === ".crushlist";
    const isStatus = lower === ".crushstatus";
    const isPic = lower === ".crushpic";

    async function getRealInfo(jid) {
      let realName = null, realPic = CRUSH_PFP;
      try { realName = await sock.getName(jid); } catch {}
      try { realPic = await sock.profilePictureUrl(jid, "image"); } catch {}
      if (!realName || realName === jid.split("@")[0]) {
        try { const ct = await sock.getContactById?.(jid); if (ct?.notify) realName = ct.notify; } catch {}
      }
      return { realName: realName || jid.split("@")[0], realPic };
    }

    if (isMy) {
      const cr = crushes[sender];
      if (!cr) return reply("No crush yet. .addcrush @person | Nickname | Age");
      const real = cr.jid ? await getRealInfo(cr.jid) : { realName: cr.name, realPic: CRUSH_PFP };
      const days = daysSince(cr.since);
      const meter = crushMeter(sender, cr.name);
      const level = meter >= 90 ? "🔥 Obsessed!" : meter >= 80 ? "❤️ Strong Crush" : meter >= 70 ? "💖 Secret Crush" : "💘 Just Noticed";
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 MY CRUSH 😍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ ✍️ Saved Name: ${cr.name}\n┊ 📞 Real Number: ${formatNum(cr.jid)}\n┊ 🔗 Chat: ${waLink(cr.jid)}\n┊ 🆔 Tag: @${cr.jid ? cr.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${cr.nickname}\n┊ 🎂 Age: ${cr.age}\n┊ 📍 From: ${cr.from}\n┊ 💘 Status: ${cr.status}\n┊ 🏆 Level: ${level}\n┊ 📅 Crushing Since: ${cr.since}\n┊ ⏳ Days Crushing: ${days} days\n┊ 💯 Crush Meter: ${meter}%\n┊ 📝 Bio: ${cr.bio}\n┊ 🤫 Secret: ${cr.secret ? "Yes - Don't tell them!" : "No"}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
        mentions: [sender, ...(cr.jid ? [cr.jid] : [])]
      }, { quoted: m });
    }

    if (isPic) {
      const cr = crushes[sender]; if (!cr?.jid) return reply("No crush pic. Tag them when adding.");
      const real = await getRealInfo(cr.jid);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 CRUSH PIC 😍 〕─⬢\n┊ ${real.realName} - ${formatNum(cr.jid)}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const cr = crushes[sender]; if (!cr) return reply("No crush yet.");
      const meter = crushMeter(sender, cr.name);
      return reply(`╭─〔 CRUSH STATUS 😍 〕─⬢\n┊ ${cr.name} (${formatNum(cr.jid)})\n┊ Crush: ${meter}% ${meter >= 90 ? "🔥 Obsessed!" : "💖 Secret"}\n┊ Days: ${daysSince(cr.since)} | Chat: ${waLink(cr.jid)}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(crushes); if (!all.length) return reply("No crushes yet.");
      const lines = all.map(([o, cr], i) => `${i + 1}. ${cr.realName || cr.name} - ${formatNum(cr.jid)} - Owner: @${o.split("@")[0]}`).join("\n┊ ");
      return sock.sendMessage(from, { text: `╭─〔 ALL CRUSHES 😍 〕─⬢\n┊ ${lines}\n╰────────────────────⬢`, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (crushes[sender]) { delete crushes[sender]; return reply("Crush removed."); } return reply("No crush saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addcrush/i, "").replace(/^\.addcr/i, "").trim();
      if (!after && !mentioned[0]) return reply(`╭─〔 ADD CRUSH 😍 〕─⬢\n┊ .addcrush @person | Nickname | Age | From | Since | Bio\n┊ Example: .addcrush @Sarah | My Secret | 21 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const crJid = mentioned[0] || null;
      if (!crJid) return reply("❌ You must TAG them to get real number + real name. Example: .addcrush @Sarah");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(crJid);
      crushes[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
        realPic: real.realPic,
        jid: crJid,
        nickname: parts[1] || "My Secret",
        age: parts[2] || "Not set",
        from: parts[3] || "Not set",
        since: parts[4] || new Date().toISOString().split("T")[0],
        bio: parts[5] || "My secret crush",
        status: "Secret Crush 🤫",
        secret: true,
        date: new Date().toLocaleDateString(),
        addedBy: sender
      };
      const cr = crushes[sender];
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 CRUSH ADDED 😍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: ${formatNum(crJid)}\n┊ 🔗 Chat: ${waLink(crJid)}\n┊ 💌 Nickname: ${cr.nickname}\n┊ 🎂 Age: ${cr.age}\n┊ 💯 Crush: ${crushMeter(sender, cr.name)}%\n┊ 🤫 Secret - Shhh!\n┊\n┊ View: .my crush | Pic: .crushpic\n╰────────────────────⬢`,
        mentions: [crJid, sender]
      }, { quoted: m });
    }
  }
};
