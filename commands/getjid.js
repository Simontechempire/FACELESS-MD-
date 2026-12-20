"use strict";
// Commands/getjid.js - FACELESS X MD
// .getjid - Get your JID / replied user JID / tagged user JID

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }

module.exports = {
  name: "getjid",
  aliases: ["jid","getid","myjid"],
  desc: "Get JID of user",
  category: "Tools",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(t)=>await sock.sendMessage(from,{text:t},{quoted:m});

    const ctx = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || {};
    let target=null, label="You";
    if(ctx.mentionedJid?.length){ target=ctx.mentionedJid[0]; label="Tagged user"; }
    else if(ctx.participant){ target=ctx.participant; label="Replied user"; }
    else if(args[0] && digits(args[0]).length>=7){ target=digits(args[0])+"@s.whatsapp.net"; label="Number"; }
    else { target=sender || m?.sender || m?.key?.participant; label="You"; }

    if(!target) return reply("❌ Could not get JID.\n\nUsage:\n.getjid - Your JID\n.getjid @user - Tagged user JID\nReply to user + .getjid");
    return reply(`🆔 *JID - ${label}*\n\n\`\`\`${target}\`\`\`\n\nNumber: ${digits(target)}\nType: ${target.endsWith("@lid") ? "LID" : target.endsWith("@g.us") ? "Group" : "JID (s.whatsapp.net)"}`);
  }
};
