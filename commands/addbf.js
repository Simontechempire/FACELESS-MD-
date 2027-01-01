"use strict";
// FACELESS MD - ADDBOYFRIEND V4 - REAL DETAILS ONLY - NO SUGGESTIONS, NO FAKE PIC
// .addboyfriend @person | Nickname | Age | From | Since | Bio
// .my boyfriend - Shows REAL name + REAL number + REAL pic + REAL about + more
// .bfinfo @person - Show person details without adding

const COUNTRIES = {
  "234": "Nigeria 🇳🇬", "233": "Ghana 🇬🇭", "254": "Kenya 🇰🇪", "27": "South Africa 🇿🇦",
  "1": "USA / Canada 🇺🇸", "44": "UK 🇬🇧", "91": "India 🇮🇳", "92": "Pakistan 🇵🇰",
  "971": "UAE 🇦🇪", "966": "Saudi Arabia 🇸🇦", "86": "China 🇨🇳", "81": "Japan 🇯🇵",
  "82": "South Korea 🇰🇷", "55": "Brazil 🇧🇷", "34": "Spain 🇪🇸", "33": "France 🇫🇷",
  "49": "Germany 🇩🇪", "39": "Italy 🇮🇹", "7": "Russia 🇷🇺", "61": "Australia 🇦🇺",
  "62": "Indonesia 🇮🇩", "63": "Philippines 🇵🇭", "84": "Vietnam 🇻🇳", "90": "Turkey 🇹🇷"
};
function getCountry(num) {
  num = String(num || "").replace(/\D/g, "");
  for (const code of Object.keys(COUNTRIES).sort((a,b) => b.length - a.length)) {
    if (num.startsWith(code)) return COUNTRIES[code];
  }
  return "Unknown";
}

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

// ===== REAL DETAILS - FETCH LIVE FROM WHATSAPP, NO FAKE =====
async function getRealInfo(sock, jid, m) {
  const number = jid.split("@")[0];
  let realName = null, realPic = null, about = null, isBusiness = false, business = null, exists = null;

  // 1. REAL NAME - 4 sources: notify > verifiedName > pushName > getName
  try {
    const contact = await sock.getContactById?.(jid);
    if (contact?.notify) realName = contact.notify;
    if (!realName && contact?.verifiedName) realName = contact.verifiedName;
    if (!realName && contact?.name) realName = contact.name;
  } catch {}
  if (!realName && m?.pushName && (m?.key?.participant === jid || m?.sender === jid)) realName = m.pushName;
  if (!realName) {
    try { const n = await sock.getName(jid); if (n && n !== number) realName = n; } catch {}
  }
  if (!realName) realName = number;

  // 2. REAL PFP - Live, no fake fallback
  try { realPic = await sock.profilePictureUrl(jid, "image"); } catch { realPic = null; }

  // 3. REAL ABOUT / BIO - fetchStatus
  try {
    const st = await sock.fetchStatus(jid);
    if (st?.status) about = st.status;
  } catch {}
  if (!about) {
    try { const st2 = await sock.fetchStatus?.(jid); if (st2?.status) about = st2.status; } catch {}
  }

  // 4. BUSINESS DETAILS
  try {
    const biz = await sock.getBusinessProfile?.(jid);
    if (biz) { isBusiness = true; business = biz; }
  } catch {}

  // 5. EXISTS ON WHATSAPP?
  try {
    const check = await sock.onWhatsApp?.(jid);
    if (check?.[0]) exists = check[0].exists;
  } catch {}

  return {
    realName, realPic, about: about || "No About set",
    isBusiness, business, exists,
    number, country: getCountry(number),
    waLink: waLink(jid),
  };
}

function buildCaption(real, bf, sender) {
  const days = daysSince(bf.since);
  const love = loveMeter(sender, bf.name);
  const ann = anniversaryIn(bf.since);
  const level = days < 30 ? "💙 New Love" : days < 180 ? "❤️ Growing Strong" : days < 365 ? "🔥 Serious" : "💍 Soulmates";
  let cap = `╭─〔 MY BOYFRIEND 💙 〕─⬢\n`;
  cap += `┊ 👤 Real Name: ${real.realName}\n`;
  cap += `┊ 📞 Real Number: +${real.number}\n`;
  cap += `┊ 🌍 Country: ${real.country}\n`;
  cap += `┊ 🔗 Chat: ${real.waLink}\n`;
  cap += `┊ 🆔 Tag: @${real.number}\n`;
  cap += `┊ 📝 About: ${real.about}\n`;
  cap += `┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n`;
  if (real.isBusiness && real.business) {
    if (real.business.description) cap += `┊ 🏢 Business: ${real.business.description}\n`;
    if (real.business.website?.[0]) cap += `┊ 🌐 Website: ${real.business.website[0]}\n`;
    if (real.business.email) cap += `┊ 📧 Email: ${real.business.email}\n`;
    if (real.business.category) cap += `┊ 📂 Category: ${real.business.category}\n`;
  }
  cap += `┊ ✅ On WhatsApp: ${real.exists === false ? "No ❌" : "Yes ✅"}\n`;
  cap += `┊ 🖼️ PFP: ${real.realPic ? "Yes ✅" : "No PFP ❌"}\n`;
  cap += `┊ ─────────────\n`;
  cap += `┊ ✍️ Saved Name: ${bf.name}\n`;
  cap += `┊ 💌 Nickname: ${bf.nickname}\n`;
  cap += `┊ 🎂 Age: ${bf.age}\n`;
  cap += `┊ 📍 From: ${bf.from}\n`;
  cap += `┊ 💍 Status: ${bf.status}\n`;
  cap += `┊ 🏆 Level: ${level}\n`;
  cap += `┊ 📅 Since: ${bf.since}\n`;
  cap += `┊ ⏳ Days Together: ${days} days\n`;
  cap += `┊ 🎉 Anniversary in: ${ann !== null ? ann + " days" : "Not set"}\n`;
  cap += `┊ 💯 Love Meter: ${love}%\n`;
  cap += `┊ 📝 Bio: ${bf.bio}\n`;
  cap += `┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`;
  return cap;
}

module.exports = {
  name: "addboyfriend",
  aliases: ["addboyfriend","addbf","myboyfriend","mybf","removebf","boyfriend","bflist","bfstatus","bfpic","bfinfo"],
  desc: "Real boyfriend - real name + real number + real pic + real about",
  category: "Fun",
  execute: async (a, b, c) => {
    let sock, m, from, reply, args;
    if (a?.sock) ({ sock, m, from, reply, args = [] } = a);
    else { sock = a; m = b; const ctx = c || {}; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; args = ctx.args || []; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });

    const sender = m?.key?.participant || m?.sender || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim();
    const lower = raw.toLowerCase();
    const mentioned = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const quotedJid = m?.message?.extendedTextMessage?.contextInfo?.participant || null;

    const isMyBf = [".my boyfriend",".myboyfriend",".my bf",".boyfriend"].includes(lower);
    const isAdd = lower.startsWith(".addboyfriend") || lower.startsWith(".addbf");
    const isRemove = lower === ".removebf";
    const isList = lower === ".bflist";
    const isStatus = lower === ".bfstatus";
    const isPic = lower === ".bfpic";
    const isInfo = lower.startsWith(".bfinfo");

    // ===== NEW: .bfinfo @person - Show details WITHOUT adding =====
    if (isInfo) {
      const target = mentioned[0] || quotedJid || null;
      if (!target) return reply("Tag person: .bfinfo @him");
      const real = await getRealInfo(sock, target, m);
      const cap = `╭─〔 PERSON DETAILS 🔍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ ✅ On WhatsApp: ${real.exists === false ? "No ❌" : "Yes ✅"}\n┊ 🖼️ PFP: ${real.realPic ? "Yes ✅" : "No PFP ❌"}\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [target] }, { quoted: m });
      return reply(cap);
    }

    if (isMyBf) {
      const bf = bfs[sender];
      if (!bf) return reply("No boyfriend yet. .addboyfriend @him | Nickname | Age");
      const real = await getRealInfo(sock, bf.jid, m);
      const cap = buildCaption(real, bf, sender);
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [sender, bf.jid] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found for this person.", mentions: [sender, bf.jid] }, { quoted: m });
    }

    if (isPic) {
      const bf = bfs[sender]; if (!bf?.jid) return reply("No boyfriend pic. Tag him when adding.");
      const real = await getRealInfo(sock, bf.jid, m);
      if (!real.realPic) return reply(`❌ ${real.realName} get no PFP.`);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 BF PIC 💙 〕─⬢\n┊ ${real.realName} - +${real.number}\n┊ About: ${real.about}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const bf = bfs[sender]; if (!bf) return reply("No boyfriend yet.");
      const real = await getRealInfo(sock, bf.jid, m);
      return reply(`╭─〔 BF STATUS 💙 〕─⬢\n┊ ${real.realName} (+${real.number})\n┊ About: ${real.about}\n┊ Love: ${loveMeter(sender, bf.name)}%\n┊ Days: ${daysSince(bf.since)} | Anniversary in: ${anniversaryIn(bf.since)} days\n┊ Chat: ${real.waLink}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(bfs); if (!all.length) return reply("No boyfriends yet.");
      let txt = `╭─〔 ALL BOYFRIENDS 💙 〕─⬢\n`;
      for (let i = 0; i < all.length; i++) {
        const [o, bf] = all[i];
        const real = await getRealInfo(sock, bf.jid, m).catch(() => ({ realName: bf.name, number: bf.jid?.split("@")[0] || "?" }));
        txt += `┊ ${i+1}. ${real.realName} - +${real.number} - Owner: @${o.split("@")[0]}\n`;
      }
      txt += `╰────────────────────⬢`;
      return sock.sendMessage(from, { text: txt, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (bfs[sender]) { delete bfs[sender]; return reply("Removed."); } return reply("No boyfriend saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addboyfriend/i, "").replace(/^\.addbf/i, "").trim();
      if (!after && !mentioned[0] && !quotedJid) return reply(`╭─〔 ADD BOYFRIEND 💙 〕─⬢\n┊ .addboyfriend @him | Nickname | Age | From | Since | Bio\n┊ Example: .addboyfriend @David | My King | 22 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const bfJid = mentioned[0] || quotedJid || null;
      if (!bfJid) return reply("❌ You must TAG him or REPLY to him to get his real number + real name. Example: .addboyfriend @David");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(sock, bfJid, m);
      bfs[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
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
      const cap = `╭─〔 BOYFRIEND ADDED 💙 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 💯 Love: ${loveMeter(sender, bf.name)}%\n┊\n┊ View: .my boyfriend | Pic: .bfpic\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [bfJid, sender] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found.", mentions: [bfJid, sender] }, { quoted: m });
    }
  }
};
