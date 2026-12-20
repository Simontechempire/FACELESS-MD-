"use strict";
// Commands/getlid.js - FACELESS X MD
// .getlid - Get LID of user (WhatsApp new LID system)

function digits(v){ return String(v||"").split("@")[0].split(":")[0].replace(/\D/g,""); }

module.exports = {
  name: "getlid",
  aliases: ["lid","getlidnumber","mylid"],
  desc: "Get LID of user",
  category: "Tools",
  ownerOnly: false,
  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; }
    if(!reply) reply=async(t)=>await sock.sendMessage(from,{text:t},{quoted:m});

    const ctx = m?.message?.extendedTextMessage?.contextInfo || m?.message?.imageMessage?.contextInfo || {};
    let targetJid=null, label="You";
    if(ctx.mentionedJid?.length){ targetJid=ctx.mentionedJid[0]; label="Tagged user"; }
    else if(ctx.participant){ targetJid=ctx.participant; label="Replied user"; }
    else if(args[0] && digits(args[0]).length>=7){ targetJid=digits(args[0])+"@s.whatsapp.net"; label="Number"; }
    else { targetJid=sender || m?.sender || m?.key?.participant; label="You"; }

    // Try to get real LID from group metadata if in group
    let lid=null;
    if(from?.endsWith("@g.us")){
      try{
        const meta=await sock.groupMetadata(from);
        const targetDigits=digits(targetJid);
        const p=meta.participants.find(x=> digits(x.id)===targetDigits || digits(x.lid)===targetDigits || digits(x.phoneNumber)===targetDigits);
        if(p?.lid) lid=p.lid;
        else if(p?.id?.endsWith("@lid")) lid=p.id;
      }catch{}
    }
    // If target itself is already LID
    if(!lid && String(targetJid).endsWith("@lid")) lid=targetJid;
    // Fallback: sock user lid for self
    if(!lid && label==="You" && sock.user?.lid) lid=sock.user.lid;

    if(!lid) return reply(`❌ *LID not found for ${label}*\n\nJID: \`${targetJid}\`\n\nLID only exists if user has new WhatsApp LID system.\nTry in a group where the user is a member.`);

    return reply(`🆔 *LID - ${label}*\n\n\`\`\`${lid}\`\`\`\n\nJID: \`${targetJid}\`\nLID Number: ${digits(lid)}`);
  }
};
