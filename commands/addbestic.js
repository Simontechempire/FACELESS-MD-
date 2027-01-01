"use strict";
// FACELESS MD - ADDBESTIE V4 - REAL DETAILS ONLY - NO SUGGESTIONS, NO FAKE PIC
// .addbestie @person | Nickname | Age | From | Since | Bio
// .my bestie - Shows REAL name + REAL number + REAL pic + REAL about + more
// .bestieinfo @person - Show person details without adding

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

global.besties = global.besties || {};
const besties = global.besties;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function bestieMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 70 + (s % 30); }

// ===== REAL DETAILS - FETCH LIVE FROM WHATSAPP, NO FAKE =====
async function getRealInfo(sock, jid, m) {
  const number = jid.split("@")[0];
  let realName = null, realPic = null, about = null, isBusiness = false, business = null, exists = null;

  // 1. REAL NAME - Try 4 sources, in order: notify > pushname > verifiedName > getName
  try {
    const contact = await sock.getContactById?.(jid);
    if (contact?.notify) realName = contact.notify;
    if (!realName && contact?.verifiedName) realName = contact.verifiedName;
    if (!realName && contact?.name) realName = contact.name;
  } catch {}
  // If na quoted / mentioned person wey just chat, their pushname dey for message
  if (!realName && m?.pushName && (m?.key?.participant === jid || m?.sender === jid)) realName = m.pushName;
  // Last try: getName
  if (!realName) {
    try { const n = await sock.getName(jid); if (n && n !== number) realName = n; } catch {}
  }
  if (!realName) realName = number; // No fake name, use number if WhatsApp no give name

  // 2. REAL PFP - Live, no fake fallback image
  try { realPic = await sock.profilePictureUrl(jid, "image"); } catch { realPic = null; }

  // 3. REAL ABOUT / BIO - fetchStatus = wetin person put for profile
  try {
    const st = await sock.fetchStatus(jid);
    if (st?.status) about = st.status;
    if (st?.setAt) about += "";
  } catch {}
  if (!about) {
    try { const st2 = await sock.fetchStatus?.(jid); if (st2?.status) about = st2.status; } catch {}
  }

  // 4. BUSINESS DETAILS - If na business account
  try {
    const biz = await sock.getBusinessProfile?.(jid);
    if (biz) {
      isBusiness = true;
      business = biz;
    }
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
  const meter = bestieMeter(sender, bf.name);
  const level = days < 30 ? "💛 New Bestie" : days < 180 ? "🧡 Close Bestie" : days < 365 ? "❤️ Day One" : "💎 Ride or Die";
  let cap = `╭─〔 MY BESTIE 💛 〕─⬢\n`;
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
  cap += `┊ 💛 Status: ${bf.status}\n`;
  cap += `┊ 🏆 Level: ${level}\n`;
  cap += `┊ 📅 Besties Since: ${bf.since}\n`;
  cap += `┊ ⏳ Days Together: ${days} days\n`;
  cap += `┊ 💯 Bestie Meter: ${meter}%\n`;
  cap += `┊ 📝 Bio: ${bf.bio}\n`;
  cap += `┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`;
  return cap;
}

module.exports = {
  name: "addbestie",
  aliases: ["addbestie","addbest","mybestie","my bestie","removebestie","bestie","bestielist","bestiestatus","bestiepic","bestieinfo"],
  desc: "Real bestie - real name + real number + real pic + real about",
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

    const isMy = [".my bestie",".mybestie",".my best",".bestie"].includes(lower);
    const isAdd = lower.startsWith(".addbestie") || lower.startsWith(".addbest");
    const isRemove = lower === ".removebestie";
    const isList = lower === ".bestielist";
    const isStatus = lower === ".bestiestatus";
    const isPic = lower === ".bestiepic";
    const isInfo = lower.startsWith(".bestieinfo");

    // ===== NEW: .bestieinfo @person - Show details WITHOUT adding =====
    if (isInfo) {
      const target = mentioned[0] || quotedJid || null;
      if (!target) return reply("Tag person: .bestieinfo @person");
      const real = await getRealInfo(sock, target, m);
      const cap = `╭─〔 PERSON DETAILS 🔍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ ✅ On WhatsApp: ${real.exists === false ? "No ❌" : "Yes ✅"}\n┊ 🖼️ PFP: ${real.realPic ? "Yes ✅" : "No PFP ❌"}\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [target] }, { quoted: m });
      return reply(cap);
    }

    if (isMy) {
      const bf = besties[sender];
      if (!bf) return reply("No bestie yet. .addbestie @person | Nickname | Age");
      // FIX: Fetch LIVE details every time, no old saved fake data
      const real = await getRealInfo(sock, bf.jid, m);
      const cap = buildCaption(real, bf, sender);
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [sender, bf.jid] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found for this person.", mentions: [sender, bf.jid] }, { quoted: m });
    }

    if (isPic) {
      const bf = besties[sender]; if (!bf?.jid) return reply("No bestie pic. Tag them when adding.");
      const real = await getRealInfo(sock, bf.jid, m);
      if (!real.realPic) return reply(`❌ ${real.realName} get no PFP.`);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 BESTIE PIC 💛 〕─⬢\n┊ ${real.realName} - +${real.number}\n┊ About: ${real.about}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const bf = besties[sender]; if (!bf) return reply("No bestie yet.");
      const real = await getRealInfo(sock, bf.jid, m);
      return reply(`╭─〔 BESTIE STATUS 💛 〕─⬢\n┊ ${real.realName} (+${real.number})\n┊ About: ${real.about}\n┊ Bestie: ${bestieMeter(sender, bf.name)}%\n┊ Days: ${daysSince(bf.since)} | Chat: ${real.waLink}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(besties); if (!all.length) return reply("No besties yet.");
      let txt = `╭─〔 ALL BESTIES 💛 〕─⬢\n`;
      for (let i = 0; i < all.length; i++) {
        const [o, bf] = all[i];
        const real = await getRealInfo(sock, bf.jid, m).catch(() => ({ realName: bf.name, number: bf.jid?.split("@")[0] || "?" }));
        txt += `┊ ${i+1}. ${real.realName} - +${real.number} - Owner: @${o.split("@")[0]}\n`;
      }
      txt += `╰────────────────────⬢`;
      return sock.sendMessage(from, { text: txt, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (besties[sender]) { delete besties[sender]; return reply("Bestie removed."); } return reply("No bestie saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addbestie/i, "").replace(/^\.addbest/i, "").trim();
      if (!after && !mentioned[0] && !quotedJid) return reply(`╭─〔 ADD BESTIE 💛 〕─⬢\n┊ .addbestie @person | Nickname | Age | From | Since | Bio\n┊ Example: .addbestie @Tobi | My Day One | 21 | Lagos | 2023-01-01 | My ride or die\n╰────────────────────⬢`);
      const bfJid = mentioned[0] || quotedJid || null;
      if (!bfJid) return reply("❌ You must TAG them or REPLY to them to get real number + real name. Example: .addbestie @Tobi");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(sock, bfJid, m);
      besties[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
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
      const cap = `╭─〔 BESTIE ADDED 💛 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 💯 Bestie: ${bestieMeter(sender, bf.name)}%\n┊\n┊ View: .my bestie | Pic: .bestiepic\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [bfJid, sender] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found.", mentions: [bfJid, sender] }, { quoted: m });
    }
  }
};
