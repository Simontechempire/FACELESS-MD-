"use strict";
// FACELESS MD - MY CRUSH - SHOW ONLY
// .my crush - Shows Real Name + Real Number + Real Pic

const CRUSH_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.crushes = global.crushes || {};
const crushes = global.crushes;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function crushMeter(a,b){ let s=0; for(let c of (a+b).toLowerCase()) s+=c.charCodeAt(0); return 60+(s%40); }

module.exports = {
  name: "mycrush",
  aliases: ["mycrush","mycr","crush"],
  desc: "Show my crush",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();
    if (raw !== ".my crush" && raw !== ".mycrush" && raw !== ".crush") return;
    const cr = crushes[sender];
    if (!cr) return reply("No crush yet. Use .addcrush @person");
    let realName = cr.realName || cr.name, realPic = cr.realPic || CRUSH_PFP;
    try { if (cr.jid) { const n = await sock.getName(cr.jid); if (n) realName = n; } } catch {}
    try { if (cr.jid) realPic = await sock.profilePictureUrl(cr.jid, "image"); } catch {}
    const days = daysSince(cr.since);
    return sock.sendMessage(from, {
      image: { url: realPic },
      caption: `╭─〔 MY CRUSH 😍 〕─⬢\n┊ 👤 Real Name: ${realName}\n┊ ✍️ Saved Name: ${cr.name}\n┊ 📞 Real Number: ${formatNum(cr.jid)}\n┊ 🔗 Chat: ${waLink(cr.jid)}\n┊ 🆔 Tag: @${cr.jid ? cr.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${cr.nickname}\n┊ 🎂 Age: ${cr.age}\n┊ 📍 From: ${cr.from}\n┊ 💘 Status: ${cr.status}\n┊ 📅 Crushing Since: ${cr.since}\n┊ ⏳ Days Crushing: ${days} days\n┊ 💯 Crush Meter: ${crushMeter(sender, cr.name)}%\n┊ 📝 Bio: ${cr.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
      mentions: [sender, ...(cr.jid ? [cr.jid] : [])]
    }, { quoted: m });
  }
};
