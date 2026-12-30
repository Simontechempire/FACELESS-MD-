"use strict";
// FACELESS MD - MY GIRLFRIEND - SHOW ONLY
// .my girlfriend - Shows Real Name + Real Number + Real Pic

const GF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.girlfriends = global.girlfriends || {};
const gfs = global.girlfriends;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a,b){ let s=0; for(let c of (a+b).toLowerCase()) s+=c.charCodeAt(0); return 70+(s%30); }

module.exports = {
  name: "mygirlfriend",
  aliases: ["mygirlfriend","mygf","girlfriend"],
  desc: "Show my girlfriend",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();
    if (raw !== ".my girlfriend" && raw !== ".mygirlfriend" && raw !== ".girlfriend") return;
    const gf = gfs[sender];
    if (!gf) return reply("No girlfriend yet. Use .addgirlfriend @her");
    let realName = gf.realName || gf.name, realPic = gf.realPic || GF_PFP;
    try { if (gf.jid) { const n = await sock.getName(gf.jid); if (n) realName = n; } } catch {}
    try { if (gf.jid) realPic = await sock.profilePictureUrl(gf.jid, "image"); } catch {}
    const days = daysSince(gf.since);
    return sock.sendMessage(from, {
      image: { url: realPic },
      caption: `╭─〔 MY GIRLFRIEND 💖 〕─⬢\n┊ 👤 Real Name: ${realName}\n┊ ✍️ Saved Name: ${gf.name}\n┊ 📞 Real Number: ${formatNum(gf.jid)}\n┊ 🔗 Chat: ${waLink(gf.jid)}\n┊ 🆔 Tag: @${gf.jid ? gf.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${gf.nickname}\n┊ 🎂 Age: ${gf.age}\n┊ 📍 From: ${gf.from}\n┊ 💍 Status: ${gf.status}\n┊ 📅 Since: ${gf.since}\n┊ ⏳ Days Together: ${days} days\n┊ 💯 Love Meter: ${loveMeter(sender, gf.name)}%\n┊ 📝 Bio: ${gf.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
      mentions: [sender, ...(gf.jid ? [gf.jid] : [])]
    }, { quoted: m });
  }
};
