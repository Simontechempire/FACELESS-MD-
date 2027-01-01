"use strict";
// FACELESS MD - ADDCRUSH V4 - REAL DETAILS ONLY - NO SUGGESTIONS, NO FAKE PIC
// .addcrush @person | Nickname | Age | From | Since | Bio
// .my crush - Shows REAL name + REAL number + REAL pic + REAL about + more
// .crushinfo @person - Show person details without adding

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

global.crushes = global.crushes || {};
const crushes = global.crushes;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function crushMeter(a, b) { let s = 0; for (let c of (a + b).toLowerCase()) s += c.charCodeAt(0); return 60 + (s % 40); }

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

function buildCaption(real, cr, sender) {
  const days = daysSince(cr.since);
  const meter = crushMeter(sender, cr.name);
  const level = meter >= 90 ? "🔥 Obsessed!" : meter >= 80 ? "❤️ Strong Crush" : meter >= 70 ? "💖 Secret Crush" : "💘 Just Noticed";
  let cap = `╭─〔 MY CRUSH 😍 〕─⬢\n`;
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
  cap += `┊ ✍️ Saved Name: ${cr.name}\n`;
  cap += `┊ 💌 Nickname: ${cr.nickname}\n`;
  cap += `┊ 🎂 Age: ${cr.age}\n`;
  cap += `┊ 📍 From: ${cr.from}\n`;
  cap += `┊ 💘 Status: ${cr.status}\n`;
  cap += `┊ 🏆 Level: ${level}\n`;
  cap += `┊ 📅 Crushing Since: ${cr.since}\n`;
  cap += `┊ ⏳ Days Crushing: ${days} days\n`;
  cap += `┊ 💯 Crush Meter: ${meter}%\n`;
  cap += `┊ 📝 Bio: ${cr.bio}\n`;
  cap += `┊ 🤫 Secret: ${cr.secret ? "Yes - Don't tell them!" : "No"}\n`;
  cap += `┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`;
  return cap;
}

module.exports = {
  name: "addcrush",
  aliases: ["addcrush","addcr","mycrush","my crush","removecrush","crush","crushlist","crushstatus","crushpic","crushinfo"],
  desc: "Real crush - real name + real number + real pic + real about",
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

    const isMy = [".my crush",".mycrush",".my cr",".crush"].includes(lower);
    const isAdd = lower.startsWith(".addcrush") || lower.startsWith(".addcr");
    const isRemove = lower === ".removecrush";
    const isList = lower === ".crushlist";
    const isStatus = lower === ".crushstatus";
    const isPic = lower === ".crushpic";
    const isInfo = lower.startsWith(".crushinfo");

    // ===== NEW: .crushinfo @person - Show details WITHOUT adding =====
    if (isInfo) {
      const target = mentioned[0] || quotedJid || null;
      if (!target) return reply("Tag person: .crushinfo @person");
      const real = await getRealInfo(sock, target, m);
      const cap = `╭─〔 PERSON DETAILS 🔍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ ✅ On WhatsApp: ${real.exists === false ? "No ❌" : "Yes ✅"}\n┊ 🖼️ PFP: ${real.realPic ? "Yes ✅" : "No PFP ❌"}\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [target] }, { quoted: m });
      return reply(cap);
    }

    if (isMy) {
      const cr = crushes[sender];
      if (!cr) return reply("No crush yet. .addcrush @person | Nickname | Age");
      const real = await getRealInfo(sock, cr.jid, m);
      const cap = buildCaption(real, cr, sender);
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [sender, cr.jid] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found for this person.", mentions: [sender, cr.jid] }, { quoted: m });
    }

    if (isPic) {
      const cr = crushes[sender]; if (!cr?.jid) return reply("No crush pic. Tag them when adding.");
      const real = await getRealInfo(sock, cr.jid, m);
      if (!real.realPic) return reply(`❌ ${real.realName} get no PFP.`);
      return sock.sendMessage(from, { image: { url: real.realPic }, caption: `╭─〔 CRUSH PIC 😍 〕─⬢\n┊ ${real.realName} - +${real.number}\n┊ About: ${real.about}\n╰────────────────────⬢` }, { quoted: m });
    }

    if (isStatus) {
      const cr = crushes[sender]; if (!cr) return reply("No crush yet.");
      const real = await getRealInfo(sock, cr.jid, m);
      const meter = crushMeter(sender, cr.name);
      return reply(`╭─〔 CRUSH STATUS 😍 〕─⬢\n┊ ${real.realName} (+${real.number})\n┊ About: ${real.about}\n┊ Crush: ${meter}% ${meter >= 90 ? "🔥 Obsessed!" : "💖 Secret"}\n┊ Days: ${daysSince(cr.since)} | Chat: ${real.waLink}\n╰────────────────────⬢`);
    }

    if (isList) {
      const all = Object.entries(crushes); if (!all.length) return reply("No crushes yet.");
      let txt = `╭─〔 ALL CRUSHES 😍 〕─⬢\n`;
      for (let i = 0; i < all.length; i++) {
        const [o, cr] = all[i];
        const real = await getRealInfo(sock, cr.jid, m).catch(() => ({ realName: cr.name, number: cr.jid?.split("@")[0] || "?" }));
        txt += `┊ ${i+1}. ${real.realName} - +${real.number} - Owner: @${o.split("@")[0]}\n`;
      }
      txt += `╰────────────────────⬢`;
      return sock.sendMessage(from, { text: txt, mentions: all.map(([o]) => o) }, { quoted: m });
    }

    if (isRemove) { if (crushes[sender]) { delete crushes[sender]; return reply("Crush removed."); } return reply("No crush saved."); }

    if (isAdd) {
      let after = raw.replace(/^\.addcrush/i, "").replace(/^\.addcr/i, "").trim();
      if (!after && !mentioned[0] && !quotedJid) return reply(`╭─〔 ADD CRUSH 😍 〕─⬢\n┊ .addcrush @person | Nickname | Age | From | Since | Bio\n┊ Example: .addcrush @Sarah | My Secret | 21 | Lagos | 2024-02-14 | My favourite\n╰────────────────────⬢`);
      const crJid = mentioned[0] || quotedJid || null;
      if (!crJid) return reply("❌ You must TAG them or REPLY to them to get real number + real name. Example: .addcrush @Sarah");
      const parts = after.split("|").map(p => p.trim()).filter(Boolean);
      const real = await getRealInfo(sock, crJid, m);
      crushes[sender] = {
        name: parts[0]?.replace("@", "") || real.realName,
        realName: real.realName,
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
      const cap = `╭─〔 CRUSH ADDED 😍 〕─⬢\n┊ 👤 Real Name: ${real.realName}\n┊ 📞 Real Number: +${real.number}\n┊ 🌍 Country: ${real.country}\n┊ 🔗 Chat: ${real.waLink}\n┊ 📝 About: ${real.about}\n┊ 💼 Account: ${real.isBusiness ? "Business ✅" : "Personal 👤"}\n┊ 💌 Nickname: ${cr.nickname}\n┊ 🎂 Age: ${cr.age}\n┊ 💯 Crush: ${crushMeter(sender, cr.name)}%\n┊ 🤫 Secret - Shhh!\n┊\n┊ View: .my crush | Pic: .crushpic\n╰────────────────────⬢`;
      if (real.realPic) return sock.sendMessage(from, { image: { url: real.realPic }, caption: cap, mentions: [crJid, sender] }, { quoted: m });
      return sock.sendMessage(from, { text: cap + "\n\n❌ No PFP found.", mentions: [crJid, sender] }, { quoted: m });
    }
  }
};
