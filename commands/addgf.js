"use strict";
// FACELESS MD - ADDGIRLFRIEND V3 - REAL NAME + REAL NUMBER + REAL PIC
// .addgirlfriend @her | Nickname | Age | From | Since | Bio
// .my girlfriend - Shows REAL name + REAL number + REAL pic

const GF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.girlfriends = global.girlfriends || {};
const gfs = global.girlfriends;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); }
function anniversaryIn(since) {
  try {
    const d = new Date(since); if (isNaN(d)) return null;
    const now = new Date(); let next = new Date(now.getFullYear(), d.getMonth(), d.getDate());
    if (next < now) next = new Date(now.getFullYear() + 1, d.getMonth(), d.getDate());
    return Math.ceil((next - now) / 86400000);
  } catch { return null; }
}

module.exports = {
  name: "addgirlfriend",
  aliases: ["addgirlfriend","addgf","mygirlfriend","mygf","removegf","girlfriend","gflist","gfstatus","gfpic"],
  desc: "Real girlfriend - real name + real number + real pic",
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
    const isMyGf = [".my girlfriend",".mygirlfriend",".my gf",".girlfriend"].includes(lower);
    const isAdd = lower.startsWith(".addgirlfriend") || lower.startsWith(".addgf");
    const isRemove = lower === ".removegf";
    const isList = lower === ".gflist";
    const isStatus = lower === ".gfstatus";
    const isPic = lower === ".gfpic";

    async function getRealInfo(jid) {
      let realName = null, realPic = GF_PFP;
      try { realName = await sock.getName(jid); } catch {}
      try { realPic = await sock.profilePictureUrl(jid, "image"); } catch {}
      if (!realName || realName === jid.split("@")[0]) {
        try { const ct = await sock.getContactById?.(jid); if (ct?.notify) realName = ct.notify; } catch {}
      }
      return { realName: realName || jid.split("@")[0], realPic };
    }

    if (isMyGf) {
      const gf = gfs[sender];
      if (!gf) return reply("No girlfriend yet. .addgirlfriend @her | Nickname | Age");
      const real = gf.jid ? await getRealInfo(gf.jid) : { realName: gf.name, realPic: GF_PFP };
      const days = daysSince(gf.since);
      const love = loveMeter(sender, gf.name);
      const ann = anniversaryIn(gf.since);
      const level = days < 30 ? "💖 New Love" : days < 180 ? "❤️ Growing Strong" : days < 365 ? "🔥 Serious" : "💍 Soulmates";
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 MY GIRLFRIEND 💖 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ ✍️ Saved Name: ${gf.name}\n┊ 📞 Real Number: ${formatNum(gf.jid)}\n┊ 🔗 Chat: ${waLink(gf.jid)}\n┊ 🆔 Tag: @${gf.jid ? gf.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${gf.nickname}\n┊ 🎂 Age: ${gf.age}\n┊ 📍 From: ${gf.from}\n┊ 💍 Status: ${gf.status}\n┊ 🏆 Level: ${level}\n┊ 📅 Since: ${gf.since}\n┊ ⏳ Days Together: ${days} days\n┊ 🎉 Anniversary in: ${ann !== null ? ann + " days" : "Not set"}\n┊ 💯 Love Meter: ${love}%\n┊ 📝 Bio: ${gf.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
        mentions: [sender, ...(gf.jid ? [gf.jid] : [])]
      }, { quoted: m });
    }

    if (isPic) {
      const gf = gfs[sender]; if (!gf?.jid) return reply("No girlfriend pic. Tag her when adding.");
      const real = await getRealInfo(gf.jid);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 GF PIC 💖 〕─⬢\n┊ ${real.realName} - ${formatNum(gf.jid)}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const gf = gfs[sender]; if (!gf) return reply("No girlfriend yet.");
      return reply(`╭─〔 GF STATUS 💖 〕─⬢\n┊ ${gf.name} (${formatNum(gf.jid)})\n┊ Love: ${loveMeter(sender, gf.name)}%\n┊ Days: ${daysSince(gf.since)} | Anniversary in: ${anniversaryIn(gf.since)} days\n┊ Chat: ${waLink(gf.jid)}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(gfs); if (!all.length) return reply("No girlfriends yet.");
      const lines = all.map(([o, gf], i) => `${i + 1}. ${gf.realName || gf.name} - ${formatNum(gf.jid)} - Owner: @${o.split("@")[0]}`).join("\n┊ ");
      return sock.sendMessage(from, { text: `╭─〔 ALL GIRLFRIENDS 💖 〕─⬢\n┊ ${lines}\n╰────────────────────⬢`, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (gfs[sender]) { delete gfs[sender]; return reply("Removed."); } return reply("No girlfriend saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addgirlfriend/i, "").replace(/^\.addgf/i, "").trim();
      if (!after && !mentioned[0]) return reply(`╭─〔 ADD GIRLFRIEND 💖 〕─⬢\n┊ .addgirlfriend @her | Nickname | Age | From | Since | Bio\n┊ Example: .addgirlfriend @Sarah | My Queen | 21 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const gfJid = mentioned[0] || null;
      if (!gfJid) return reply("❌ You must TAG her to get her real number + real name. Example: .addgirlfriend @Sarah");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(gfJid);
      gfs[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
        realPic: real.realPic,
        jid: gfJid,
        nickname: parts[1] || "My Love",
        age: parts[2] || "Not set",
        from: parts[3] || "Not set",
        since: parts[4] || new Date().toISOString().split("T")[0],
        bio: parts[5] || "My favourite person",
        status: "In a Relationship ❤️",
        date: new Date().toLocaleDateString(),
        addedBy: sender
      };
      const gf = gfs[sender];
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 GIRLFRIEND ADDED 💖 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: ${formatNum(gfJid)}\n┊ 🔗 Chat: ${waLink(gfJid)}\n┊ 💌 Nickname: ${gf.nickname}\n┊ 🎂 Age: ${gf.age}\n┊ 💯 Love: ${loveMeter(sender, gf.name)}%\n┊\n┊ View: .my girlfriend | Pic: .gfpic\n╰────────────────────⬢`,
        mentions: [gfJid, sender]
      }, { quoted: m });
    }
  }
};
