function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }

// ===== REAL ENGINE INSIDE delete.js - SAME AS AGS ENGINE =====
// AGS deletes with: await sock.sendMessage(group, { delete: m.key }, { groupStatus: true })
// We do the same. Reply alone does NOT give real m.key, so we save it when it arrives.
const lastStatus = new Map(); // groupJid -> [ { key, participant, time } ]

function isGroupStatusMsg(m){
  if(!m) return false;
  if(m.isGroupStatus === true) return true;
  const msg = m.message || {};
  if(msg.groupStatusMessageV2 || msg.groupStatusMessage) return true;
  if(msg.ephemeralMessage?.message?.groupStatusMessageV2) return true;
  if(msg.viewOnceMessage?.message?.groupStatusMessageV2) return true;
  if(msg.viewOnceMessageV2?.message?.groupStatusMessageV2) return true;
  return false;
}

async function botIsAdmin(sock, group){
  try{
    const meta = await sock.groupMetadata(group);
    const me = meta.participants.find(x => digits(x.id)===digits(sock.user?.id) || digits(x.phoneNumber)===digits(sock.user?.id) || digits(x.lid)===digits(sock.user?.id));
    return !!(me && (me.admin==="admin" || me.admin==="superadmin"));
  }catch{ return false; }
}

// REAL delete for everyone - same as AGS
async function deleteForEveryone(sock, from, key, isStatus){
  // Status: use full m.key + groupStatus:true - EXACTLY like AGS
  if(isStatus){
    try{ await sock.sendMessage(from, { delete: key }, { groupStatus: true }); return true; }
    catch(e1){
      try{ await sock.sendMessage(from, { delete: key }); return true; }
      catch(e2){ console.log("[DEL STATUS FAIL]", e1.message, "|", e2.message); return false; }
    }
  }
  // Normal message: use delete object
  try{ await sock.sendMessage(from, { delete: key }); return true; }
  catch(e){ console.log("[DEL NORMAL FAIL]", e.message); return false; }
}
// ===== END ENGINE =====

module.exports = {
  name: "delete",
  aliases: ["del", "d"],
  desc: "Delete replied message / group status for everyone",
  category: "Group",
  ownerOnly: false,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    try {
      const isGroup = String(from||"").endsWith("@g.us");
      const arg0 = String(args[0]||"").toLowerCase();

      // Bot must be admin to delete OTHER person's message/status for everyone
      // If bot is not admin, WhatsApp only deletes for you - no code can bypass this
      if (isGroup && !(await botIsAdmin(sock, from))) {
        return reply(`> ${toSC('Bot must be admin to delete for everyone')}`);
      }

      // ===== 1. .d status / .delete status - delete LAST group status, no reply needed =====
      if (arg0 === "status" || arg0 === "groupstatus" || arg0 === "gs") {
        if (!isGroup) return reply(`> ${toSC('Use this inside a group')}`);
        const list = lastStatus.get(from) || [];
        if (!list.length) return reply(`> ${toSC('No group status found. Bot must see the status when it arrives')}`);
        const target = list[0];
        const ok = await deleteForEveryone(sock, from, target.key, true);
        if (ok) {
          list.splice(0, 1);
          try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}
          return;
        }
        return reply(`> ${toSC('Failed to delete. Status must be fresh')}`);
      }

      // ===== 2. GET QUOTED MESSAGE =====
      const msg = m.message || {};
      const ctx = msg.extendedTextMessage?.contextInfo
        || msg.imageMessage?.contextInfo
        || msg.videoMessage?.contextInfo
        || msg.audioMessage?.contextInfo
        || msg.stickerMessage?.contextInfo
        || msg.documentMessage?.contextInfo
        || msg.ephemeralMessage?.message?.extendedTextMessage?.contextInfo
        || msg.viewOnceMessage?.message?.extendedTextMessage?.contextInfo
        || null;

      const stanzaId = ctx?.stanzaId || null;
      const participant = ctx?.participant || ctx?.participantJid || null;

      // Is the quoted message a group status?
      let quotedIsStatus = ctx?.isGroupStatus === true;
      if (ctx?.quotedMessage) {
        const q = ctx.quotedMessage;
        if (q.groupStatusMessageV2 || q.groupStatusMessage || q.ephemeralMessage?.message?.groupStatusMessageV2) quotedIsStatus = true;
      }

      // ===== 3. NO REPLY? - If in group and last status exists, delete that status =====
      // This is your case: you type .d in the person's status, no reply needed
      if (!stanzaId) {
        if (isGroup && (lastStatus.get(from) || []).length) {
          const target = lastStatus.get(from)[0];
          const ok = await deleteForEveryone(sock, from, target.key, true);
          if (ok) {
            lastStatus.get(from).splice(0, 1);
            try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}
            return;
          }
        }
        return reply(`> ${toSC('Reply to a message to delete it')}`);
      }

      // ===== 4. REPLY TO GROUP STATUS - use SAVED REAL m.key like AGS =====
      if (quotedIsStatus) {
        const list = lastStatus.get(from) || [];
        let targetKey = null;
        const found = list.find(x => x.key?.id === stanzaId);
        if (found) targetKey = found.key;
        // Fallback: if not saved, build key from stanzaId + participant
        if (!targetKey) targetKey = { remoteJid: from, fromMe: false, id: stanzaId, participant: participant };
        const ok = await deleteForEveryone(sock, from, targetKey, true);
        if (ok) {
          const i = list.findIndex(x => x.key?.id === stanzaId);
          if (i >= 0) list.splice(i, 1);
          try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}
          return;
        }
        return reply(`> ${toSC('Failed to delete status. Bot must be admin')}`);
      }

      // ===== 5. REPLY TO NORMAL MESSAGE - delete for everyone =====
      // Normal messages: delete with { remoteJid, fromMe, id, participant }
      const normalKey = {
        remoteJid: from,
        fromMe: participant ? false : true,
        id: stanzaId,
        participant: participant
      };
      const ok = await deleteForEveryone(sock, from, normalKey, false);
      if (ok) {
        try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}
        return;
      }
      return reply(`> ${toSC('Failed to delete')}`);

    } catch (e) {
      console.log("[DELETE ERROR]", e.message)
      return // SILENT
    }
  },

  // ===== ENGINE PART 2 - Runs on every message via sessionManager onMessage =====
  // Saves the REAL m.key the second a group status arrives - same as AGS engine
  // Without this, .d can NEVER delete status for everyone
  onMessage: async ({ sock, m, from }) => {
    try {
      if (!m || !m.message) return;
      if (!String(from||"").endsWith("@g.us")) return;
      if (!isGroupStatusMsg(m)) return;
      if (!lastStatus.has(from)) lastStatus.set(from, []);
      const arr = lastStatus.get(from);
      if (arr.some(x => x.key?.id === m.key?.id)) return;
      arr.unshift({ key: m.key, participant: m.key?.participant, time: Date.now() });
      if (arr.length > 10) arr.length = 10;
      console.log(`[DEL ENGINE] Saved status ${m.key?.id} from ${m.key?.participant}`);
    } catch {}
  }
};
