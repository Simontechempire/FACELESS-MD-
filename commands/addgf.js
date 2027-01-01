"use strict";
// FACELESS MD - ADDGIRLFRIEND V4 - REAL DETAILS ONLY - NO SUGGESTIONS, NO FAKE PIC
// .addgirlfriend @her | Nickname | Age | From | Since | Bio
// .my girlfriend - Shows REAL name + REAL number + REAL pic + REAL about + more
// .gfinfo @her - Show person details without adding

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

function buildCaption(real, gf, sender) {
  const days = daysSince(gf.since);
  const love = loveMeter(sender, gf.name);
  const ann = anniversaryIn(gf.since);
  const level = days < 30 ? "💖 New Love" : days < 180 ? "❤️ Growing Strong" : days < 365 ? "🔥 Serious" : "💍 Soulmates";
  let cap = `╭─〔 MY GIRLFRIEND 💖 〕─⬢\n`;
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
  cap += `┊ ✍️ Saved Name: ${gf.name}\n`;
  cap += `┊ 💌 Nickname: ${gf.nickname}\n`;
  cap += `┊ 🎂 Age: ${gf.age}\n`;
  cap += `┊ 📍 From: ${gf.from}\n`;
  cap += `┊ 💍 Status: ${gf.status}\n`;
  cap += `┊ 🏆 Level: ${level}\n`;
  cap += `┊ 📅 Since: ${gf.since}\n`;
  cap += `┊ ⏳ Days Together: ${days} days\n`;
  cap += `┊ 🎉 Anniversary in: ${ann !== null ? ann + " days" : "Not set"}\n`;
  cap += `┊ 💯 Love Meter: ${love}%\n`;
  cap += `┊ 📝 Bio: ${gf.bio}\n`;
  cap += `┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`;
  return cap;
}

module.exports = {
  name: "addgirlfriend",
  aliases: ["addgirlfriend","addgf","mygirlfriend","mygf","removegf","girlfriend","gflist","gfstatus","gfpic","gfinfo"],
  desc: "Real girlfriend - real name + real number + real pic + real about",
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

    const isMyGf = [".my girlfriend",".mygirlfriend",".my gf",".girlfriend"].includes(lower);
    const isAdd = lower.startsWith(".addgirlfriend") || lower.startsWith(".addgf");
    const isRemove = lower === ".removegf";
    const isList = lower === ".gflist";
    const isStatus = lower === ".gfstatus";
    const isPic = lower === ".gfpic";
    const isInfo = lower.startsWith(".gfinfo");

    // ===== NEW: .gfinfo @her - Show details WITHOUT adding =====
    if (isInfo) {
      const target = mentioned[0] || quotedJid || null;
      if (!target) return reply("Tag person: .gfinfo @her");
      const real = await getRealInfo(sock, target, m);
      const cap = `╭─〔 PERSON DETAILS 🔍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ ✅ On WhatsApp: ${real.exists === false ? "No ❌" : "Yes ✅"}\n┊ 🖼️ PFP: ${real.realPic ? "Yes ✅" : "No PFP ❌"}\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [target] }, { quoted: m });
      return reply(cap);
    }

    if (isMyGf) {
      const gf = gfs[sender];
      if (!gf) return reply("No girlfriend yet. .addgirlfriend @her | Nickname | Age");
      const real = await getRealInfo(sock, gf.jid, m);
      const cap = buildCaption(real, gf, sender);
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [sender, gf.jid] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found for this person.", mentions: [sender, gf.jid] }, { quoted: m });
    }

    if (isPic) {
      const gf = gfs[sender]; if (!gf?.jid) return reply("No girlfriend pic. Tag her when adding.");
      const real = await getRealInfo(sock, gf.jid, m);
      if (!real.realPic) return reply(`❌ ${real.realName} get no PFP.`);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 GF PIC 💖 〕─⬢\n┊ ${real.realName} - +${real.number}\n┊ About: ${real.about}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const gf = gfs[sender]; if (!gf) return reply("No girlfriend yet.");
      const real = await getRealInfo(sock, gf.jid, m);
      return reply(`╭─〔 GF STATUS 💖 〕─⬢\n┊ ${real.realName} (+${real.number})\n┊ About: ${real.about}\n┊ Love: ${loveMeter(sender, gf.name)}%\n┊ Days: ${daysSince(gf.since)} | Anniversary in: ${anniversaryIn(gf.since)} days\n┊ Chat: ${real.waLink}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(gfs); if (!all.length) return reply("No girlfriends yet.");
      let txt = `╭─〔 ALL GIRLFRIENDS 💖 〕─⬢\n`;
      for (let i = 0; i < all.length; i++) {
        const [o, gf] = all[i];
        const real = await getRealInfo(sock, gf.jid, m).catch(() => ({ realName: gf.name, number: gf.jid?.split("@")[0] || "?" }));
        txt += `┊ ${i+1}. ${real.realName} - +${real.number} - Owner: @${o.split("@")[0]}\n`;
      }
      txt += `╰────────────────────⬢`;
      return sock.sendMessage(from, { text: txt, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (gfs[sender]) { delete gfs[sender]; return reply("Removed."); } return reply("No girlfriend saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addgirlfriend/i, "").replace(/^\.addgf/i, "").trim();
      if (!after && !mentioned[0] && !quotedJid) return reply(`╭─〔 ADD GIRLFRIEND 💖 〕─⬢\n┊ .addgirlfriend @her | Nickname | Age | From | Since | Bio\n┊ Example: .addgirlfriend @Sarah | My Queen | 21 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const gfJid = mentioned[0] || quotedJid || null;
      if (!gfJid) return reply("❌ You must TAG her or REPLY to her to get her real number + real name. Example: .addgirlfriend @Sarah");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(sock, gfJid, m);
      gfs[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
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
      const cap = `╭─〔 GIRLFRIEND ADDED 💖 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ 💌 Nickname: ${gf.nickname}\n┊ 🎂 Age: ${gf.age}\n┊ 💯 Love: ${loveMeter(sender, gf.name)}%\n┊\n┊ View: .my girlfriend | Pic: .gfpic\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [gfJid, sender] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found.", mentions: [gfJid, sender] }, { quoted: m });
    }
  }
};
