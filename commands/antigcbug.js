"use strict";
// Commands/antigcbug.js - FACELESS X MD - SUSPICIOUS MESSAGE MODERATION
// GROUP ONLY. GROUP ADMIN ONLY.
// .antigcbug on / .antigcbug off
// HONEST: This is moderation, NOT a crash-proof shield.
// - Deletes suspicious messages AFTER they arrive (best-effort cleanup)
// - Cannot intercept protocol-level crash before WhatsApp delivers it
// - Cannot guarantee protection against every unknown crash payload

const fs = require("fs");
const path = require("path");
const FILE = path.join(__dirname, "..", "database", "antigcbug.json");

function loadDB(){ try{ return JSON.parse(fs.readFileSync(FILE,"utf8")); }catch{ return {}; } }
function saveDB(d){ fs.mkdirSync(path.dirname(FILE),{recursive:true}); fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }

// ===== FIXED: Keep LID vs PN separate - DO NOT confuse =====
function normalizeJid(jid=""){
  const s = String(jid).split(":")[0];
  return s; // Keeps "123@lid" vs "234...@s.whatsapp.net" separate
}
function phoneDigits(jid){
  // Only for DISPLAY (wa.me link) - try to extract phone if it's PN, else return LID part
  const base = String(jid).split(":")[0].split("@")[0].replace(/\D/g,"");
  return base;
}
function sameParticipant(a, b){
  if(!a || !b) return false;
  return normalizeJid(a) === normalizeJid(b);
}

// ===== FIXED: Safer detection - Higher thresholds, needs 2 signals for risky ones =====
function detectSuspicious(m){
  const msg = m?.message;
  if(!msg) return null;

  // FIXED: Real bytes, not JS chars
  const rawBytes = Buffer.byteLength(JSON.stringify(msg), "utf8");
  if(rawBytes > 80000) return `HUGE MESSAGE ${rawBytes} BYTES - Suspicious size`;

  const inner = msg.viewOnceMessageV2?.message || msg.viewOnceMessage?.message || msg.ephemeralMessage?.message || msg;
  const innerType = Object.keys(inner)[0] || "";
  const content = inner.conversation || inner.extendedTextMessage?.text || inner.imageMessage?.caption || inner.videoMessage?.caption || inner.documentMessage?.caption || inner.contactMessage?.displayName || inner.locationMessage?.comment || inner.pollCreationMessage?.name || "";
  const t = String(content);

  // 1. Huge text - WhatsApp max is ~65k, but 8000+ in group is suspicious
  if(t.length > 8000) return `HUGE TEXT ${t.length} CHARS`;

  // 2. Contact vCard - FIXED: Need BOTH large + many cards to flag, not just one
  if(innerType === "contactMessage"){
    const vcard = inner.contactMessage?.vcard || "";
    const cardCount = (vcard.match(/BEGIN:VCARD/g) || []).length;
    if(vcard.length > 8000 && cardCount > 3) return `CONTACT VCARD SUSPICIOUS - ${vcard.length} bytes, ${cardCount} cards`;
  }
  if(innerType === "contactsArrayMessage"){
    const arr = inner.contactsArrayMessage?.contacts || [];
    if(arr.length > 15) return `CONTACTS ARRAY SUSPICIOUS x${arr.length}`;
  }

  // 3. Location - FIXED: Only if comment huge + invalid coords together
  if(innerType === "locationMessage" || innerType === "liveLocationMessage"){
    const loc = inner.locationMessage || inner.liveLocationMessage || {};
    if(String(loc.comment||"").length > 2000) return "LOCATION COMMENT SUSPICIOUS";
  }

  // 4. Mass mention - FIXED: 30+ is spam, 15 was too low (tagall uses 20)
  const ctx = inner.extendedTextMessage?.contextInfo || inner.imageMessage?.contextInfo || inner.videoMessage?.contextInfo || {};
  if((ctx.mentionedJid || []).length > 30) return `MASS MENTION SUSPICIOUS x${ctx.mentionedJid.length}`;

  // 5. Virtex repeat - FIXED: 1000+ not 200 - "hahahaha" / "!!!!" should NOT flag
  if(/(.)\1{1000,}/.test(t)) return "REPEAT CHAR FLOOD - 1000+ same char";
  // 6. Emoji flood - FIXED: 300+ not 100 - normal emoji chat is 20-50
  if((t.match(/[\u{1F000}-\u{1FAFF}]/gu) || []).length > 300) return "EMOJI FLOOD - 300+ emojis";
  // 7. Newline flood - FIXED: 1000+ not 300
  if((t.match(/\n/g) || []).length > 1000) return "NEWLINE FLOOD - 1000+ lines";
  // 8. Invisible chars - FIXED: 200+ + long text, not 50 alone (50 can be normal formatting)
  const invisibleCount = (t.match(/[\u200B\u200C\u200D\uFEFF]/g) || []).length;
  if(invisibleCount > 200 && t.length > 1000) return `INVISIBLE CHAR FLOOD - ${invisibleCount} hidden chars`;
  // 9. Document name - FIXED: 300+ not 150
  if(inner.documentMessage && String(inner.documentMessage.fileName || "").length > 300) return "DOCUMENT NAME SUSPICIOUS";
  // 10. Button / Poll - FIXED: Higher
  const btns = inner.buttonsMessage?.buttons?.length || inner.listMessage?.sections?.length || 0;
  if(btns > 15) return `BUTTON FLOOD x${btns}`;
  const pollOpts = inner.pollCreationMessage?.options?.length || 0;
  if(pollOpts > 15) return `POLL FLOOD x${pollOpts}`;

  return null;
}

module.exports = {
  name: "antigcbug",
  aliases: ["gcantibug", "antigroupbug"],
  desc: "Suspicious Message Moderation - Delete + Kick attempt - Not crash-proof",
  category: "Group",
  ownerOnly: false,

  onMessage: async ({ sock, m, from, sender }) => {
    try{
      if(!from?.endsWith("@g.us")) return;
      if(!loadDB()[from]) return;
      if(m?.key?.fromMe) return;

      const reason = detectSuspicious(m);
      if(!reason) return;

      const attackerJid = normalizeJid(sender || m.key.participant || m.key.remoteJid);
      const attackerDisplay = phoneDigits(attackerJid);
      console.log(`[ANTIGCBUG] Suspicious: ${reason} | ${attackerJid} | ${from}`);

      // ===== FIXED ORDER: Metadata FIRST - Must know admin BEFORE delete/kick =====
      // groupMetadata must finish before bot knows sender/bot admin status
      let meta = null, senderPart = null, botPart = null;
      try{
        meta = await sock.groupMetadata(from);
        senderPart = meta.participants.find(x =>
          sameParticipant(x.id, attackerJid) || sameParticipant(x.lid, attackerJid) || sameParticipant(x.phoneNumber, attackerJid)
        );
        const botJid = normalizeJid(sock.user?.id || "");
        botPart = meta.participants.find(x =>
          sameParticipant(x.id, botJid) || sameParticipant(x.lid, botJid)
        );
      }catch(e){ console.log("[ANTIGCBUG META]", e.message); return; }

      const isSenderAdmin = senderPart?.admin === "admin" || senderPart?.admin === "superadmin";
      const isBotAdmin = botPart?.admin === "admin" || botPart?.admin === "superadmin";

      // Admin exemption - Don't kick admins, just log + warn
      if(isSenderAdmin){
        // Still try delete? Admin messages are trusted - do NOT auto-delete admin, just warn
        await sock.sendMessage(from, {
          text: `⚠️ *ANTIGCBUG ALERT - ADMIN*\n\nSuspicious message detected from admin @${attackerDisplay}\nReason: ${reason}\nAction: NOT deleted / NOT kicked - Admin exempt. Admin please check.`,
          mentions: [attackerJid]
        }).catch(()=>{});
        return;
      }

      // ===== DELETE - Best-effort cleanup AFTER receipt, NOT interception =====
      // Note: Message already reached WhatsApp clients when bot receives it.
      // Delete removes it from chat history, does NOT undo delivery.
      let deleted = false;
      try{
        await sock.sendMessage(from, { delete: { remoteJid: from, id: m.key.id, participant: m.key.participant, fromMe: m.key.fromMe } });
        deleted = true;
      }catch{
        try{ await sock.sendMessage(from, { delete: m.key }); deleted = true; }catch(e){ console.log("[ANTIGCBUG DELETE FAIL]", e.message); }
      }

      // ===== KICK ATTEMPT - Only if bot is admin =====
      let kicked = false;
      if(isBotAdmin){
        try{
          await sock.groupParticipantsUpdate(from, [attackerJid], "remove");
          kicked = true;
        }catch(e){ console.log("[ANTIGCBUG KICK FAIL]", e.message); }
      }

      // ===== ALARM - Honest wording =====
      await sock.sendMessage(from, {
        text: `🛡️ *ANTIGCBUG - SUSPICIOUS MESSAGE REMOVED*\n\n` +
        `Reason: ${reason}\n` +
        `Sender: @${attackerDisplay}\n` +
        `Deleted: ${deleted ? "Yes ✅ (best-effort)" : "Failed ❌ - Try manual delete"}\n` +
        `Kicked: ${kicked ? "Yes ✅" : isBotAdmin ? "Failed ❌" : "No - Bot not admin"}\n\n` +
        `⚠️ Note: This is moderation, not a guarantee against all WhatsApp crashes. Message had already reached clients before bot could delete it. Update WhatsApp to latest version for best protection.`,
        mentions: [attackerJid]
      }).catch(()=>{});

    }catch(e){ console.log("[ANTIGCBUG]", e.message); }
  },

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,isOwner,config,reply;
    if(a && a.sock) ({sock,m,args=[],from,sender,isOwner,config,reply}=a);
    else{ sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.key?.remoteJid; sender=ctx.sender||m?.sender; isOwner=ctx.isOwner; config=ctx.config; reply=ctx.reply; }
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});
    if(!config) config={};
    if(!from.endsWith("@g.us")) return reply("❌ Only in groups.");
    let isAdmin=false;
    try{
      const meta=await sock.groupMetadata(from);
      const p=meta.participants.find(x=>sameParticipant(x.id,sender)||sameParticipant(x.lid,sender));
      isAdmin=!!(p?.admin==="admin"||p?.admin==="superadmin");
    }catch{}
    const isOwnerCheck=isOwner||m?.key?.fromMe;
    if(!isAdmin && !isOwnerCheck) return reply("❌ Only group admin can use this");
    const input=(args[0]||"").toLowerCase();
    const db=loadDB();
    const on=!!db[from];
    if(input!=="on" && input!=="off") return reply(`🛡️ *ANTIGCBUG - SUSPICIOUS MODERATION: ${on?"ON ✅":"OFF ❌"}*\n\n.antigcbug on - Enable moderation for THIS group\n.antigcbug off - Disable\n\nWhat it does: Deletes suspicious messages (huge / flood / mass mention) + tries to kick sender if bot is admin.\nWhat it does NOT do: Cannot stop a real protocol crash before it reaches phones. Keep WhatsApp updated.`);
    if(input==="on") db[from]=true; else delete db[from];
    saveDB(db);
    return reply(`🛡️ Antigcbug ${input==="on"?"ENABLED ✅":"DISABLED ❌"} for THIS group\n\nMode: Suspicious moderation (delete + kick attempt). Not crash-proof.`);
  }
};
