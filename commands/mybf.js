"use strict";
// FACELESS MD - MY BOYFRIEND - SHOW ONLY
// .my boyfriend - Shows Real Name + Real Number + Real Pic

const BF_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";
global.boyfriends = global.boyfriends || {};
const bfs = global.boyfriends;

function formatNum(jid) { return jid ? "+" + jid.split("@")[0] : "Not set"; }
function waLink(jid) { return jid ? `https://wa.me/${jid.split("@")[0]}` : ""; }
function daysSince(d) { try { const x = new Date(d); if (isNaN(x)) return 0; return Math.floor((Date.now() - x.getTime()) / 86400000); } catch { return 0; } }
function loveMeter(a,b){ let s=0; for(let c of (a+b).toLowerCase()) s+=c.charCodeAt(0); return 70+(s%30); }

module.exports = {
  name: "myboyfriend",
  aliases: ["myboyfriend","mybf","boyfriend"],
  desc: "Show my boyfriend",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();
    if (raw !== ".my boyfriend" && raw !== ".myboyfriend" && raw !== ".boyfriend") return;
    const bf = bfs[sender];
    if (!bf) return reply("No boyfriend yet. Use .addboyfriend @him");
    let realName = bf.realName || bf.name, realPic = bf.realPic || BF_PFP;
    try { if (bf.jid) { const n = await sock.getName(bf.jid); if (n) realName = n; } } catch {}
    try { if (bf.jid) realPic = await sock.profilePictureUrl(bf.jid, "image"); } catch {}
    const days = daysSince(bf.since);
    return sock.sendMessage(from, {
      image: { url: realPic },
      caption: `╭─〔 MY BOYFRIEND 💙 〕─⬢\n┊ 👤 Real Name: ${realName}\n┊ ✍️ Saved Name: ${bf.name}\n┊ 📞 Real Number: ${formatNum(bf.jid)}\n┊ 🔗 Chat: ${waLink(bf.jid)}\n┊ 🆔 Tag: @${bf.jid ? bf.jid.split("@")[0] : "—"}\n┊ 💌 Nickname: ${bf.nickname}\n┊ 🎂 Age: ${bf.age}\n┊ 📍 From: ${bf.from}\n┊ 💍 Status: ${bf.status}\n┊ 📅 Since: ${bf.since}\n┊ ⏳ Days Together: ${days} days\n┊ 💯 Love Meter: ${loveMeter(sender, bf.name)}%\n┊ 📝 Bio: ${bf.bio}\n┊\n┊ Owner: @${sender.split('@')[0]}\n╰────────────────────⬢`,
      mentions: [sender, ...(bf.jid ? [bf.jid] : [])]
    }, { quoted: m });
  }
};
