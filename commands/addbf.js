"use strict";
// FACELESS MD - ADDBOYFRIEND V3 - REAL NAME + REAL NUMBER + REAL PIC
// .addboyfriend @person | Nickname | Age | From | Since | Bio
// .my boyfriend - Shows REAL name + REAL number + REAL pic

const BF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.boyfriends = global.boyfriends || {};
const bfs = global.boyfriends;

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
  name: "addboyfriend",
  aliases: ["addboyfriend","addbf","myboyfriend","mybf","removebf","boyfriend","bflist","bfstatus","bfpic"],
  desc: "Real boyfriend - real name + real number + real pic",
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
    const isMyBf = [".my boyfriend",".myboyfriend",".my bf",".boyfriend"].includes(lower);
    const isAdd = lower.startsWith(".addboyfriend") || lower.startsWith(".addbf");
    const isRemove = lower === ".removebf";
    const isList = lower === ".bflist";
    const isStatus = lower === ".bfstatus";
    const isPic = lower === ".bfpic";

    // Helper: Get REAL name + REAL pic from WhatsApp
    async function getRealInfo(jid) {
      let realName = null, realPic = BF_PFP;
      try { realName = await sock.getName(jid); } catch {}
      try { realPic = await sock.profilePictureUrl(jid, "image"); } catch {}
      // Fallback: pushName if in group
      if (!realName || realName === jid.split("@")[0]) {
        try { const c = await sock.getContactById?.(jid); if (c?.notify) realName = c.notify; } catch {}
      }
      return { realName: realName || jid.split("@")[0], realPic };
    }

    if (isMyBf) {
      const bf = bfs[sender];
      if (!bf) return reply("No boyfriend yet. .addboyfriend @him | Nickname | Age");
      // Refresh real name/pic every time you view
      const real = bf.jid ? await getRealInfo(bf.jid) : { realName: bf.name, realPic: BF_PFP };
      const days = daysSince(bf.since);
      const love = loveMeter(sender, bf.name);
      const ann = anniversaryIn(bf.since);
      const level = days < 30 ? "💙 New Love" : days < 180 ? "❤️ Growing Strong" : days < 365 ? "🔥 Serious" : "💍 Soulmates";
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 MY BOYFRIEND 💙 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ ✍️ Saved Name: ${bf.name}\n┊ 📞 Real Number: ${formatNum(bf.jid)}\n┊ 🔗 Chat: ${waLink(bf.jid)}\n┊ 🆔 Tag: @${bf.jid ? bf.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 📍 From: ${bf.from}\n┊ 💍 Status: ${bf.status}\n┊ 🏆 Level: ${level}\n┊ 📅 Since: ${bf.since}\n┊ ⏳ Days Together: ${days} days\n┊ 🎉 Anniversary in: ${ann !== null ? ann + " days" : "Not set"}\n┊ 💯 Love Meter: ${love}%\n┊ 📝 Bio: ${bf.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
        mentions: [sender, ...(bf.jid ? [bf.jid] : [])]
      }, { quoted: m });
    }

    if (isPic) {
      const bf = bfs[sender]; if (!bf?.jid) return reply("No boyfriend pic. Tag him when adding.");
      const real = await getRealInfo(bf.jid);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 BF PIC 💙 〕─⬢\n┊ ${real.realName} - ${formatNum(bf.jid)}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const bf = bfs[sender]; if (!bf) return reply("No boyfriend yet.");
      return reply(`╭─〔 BF STATUS 💙 〕─⬢\n┊ ${bf.name} (${formatNum(bf.jid)})\n┊ Love: ${loveMeter(sender, bf.name)}%\n┊ Days: ${daysSince(bf.since)} | Anniversary in: ${anniversaryIn(bf.since)} days\n┊ Chat: ${waLink(bf.jid)}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(bfs); if (!all.length) return reply("No boyfriends yet.");
      const lines = all.map(([o, bf], i) => `${i + 1}. ${bf.realName || bf.name} - ${formatNum(bf.jid)} - Owner: @${o.split("@")[0]}`).join("\n┊ ");
      return sock.sendMessage(from, { text: `╭─〔 ALL BOYFRIENDS 💙 〕─⬢\n┊ ${lines}\n╰────────────────────⬢`, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (bfs[sender]) { delete bfs[sender]; return reply("Removed."); } return reply("No boyfriend saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addboyfriend/i, "").replace(/^\.addbf/i, "").trim();
      if (!after && !mentioned[0]) return reply(`╭─〔 ADD BOYFRIEND 💙 〕─⬢\n┊ .addboyfriend @him | Nickname | Age | From | Since | Bio\n┊ Example: .addboyfriend @David | My King | 22 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const bfJid = mentioned[0] || null;
      if (!bfJid) return reply("❌ You must TAG him to get his real number + real name. Example: .addboyfriend @David");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      // parts[0] is @tag, so real info comes from tag, not typed name
      const real = await getRealInfo(bfJid);
      bfs[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
        realPic: real.realPic,
        jid: bfJid,
        nickname: parts[1] || "My Love",
        age: parts[2] || "Not set",
        from: parts[3] || "Not set",
        since: parts[4] || new Date().toISOString().split("T")[0],
        bio: parts[5] || "My favourite person",
        status: "In a Relationship ❤️",
        date: new Date().toLocaleDateString(),
        addedBy: sender
      };
      const bf = bfs[sender];
      return sock.sendMessage(from, {
        image: { url: real.realPic },
        caption: `╭─〔 BOYFRIEND ADDED 💙 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: ${formatNum(bfJid)}\n┊ 🔗 Chat: ${waLink(bfJid)}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 💯 Love: ${loveMeter(sender, bf.name)}%\n┊\n┊ View: .my boyfriend | Pic: .bfpic\n╰────────────────────⬢`,
        mentions: [bfJid, sender]
      }, { quoted: m });
    }
  }
};
