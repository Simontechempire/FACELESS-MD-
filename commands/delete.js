function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }

// Same as AGS - save the REAL m.key when status arrives
const lastStatus = new Map(); // group -> [ { key, participant, time } ]

module.exports = {
  name: "delete",
  aliases: ["del", "d"],
  desc: "Reply to status + .d = delete for everyone - same method as antigroupstatus",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });

    try {
      const isGroup = String(from||"").endsWith("@g.us");
      if (!isGroup) return reply(`> ${toSC('Use this inside a group')}`);

      // Bot must be admin - same rule as AGS
      try {
        const meta = await sock.groupMetadata(from);
        const me = meta.participants.find(x => digits(x.id)===digits(sock.user?.id) || digits(x.phoneNumber)===digits(sock.user?.id) || digits(x.lid)===digits(sock.user?.id));
        if (!(me && (me.admin==="admin" || me.admin==="superadmin"))) return reply(`> ${toSC('Bot must be admin to delete for everyone')}`);
      } catch {}

      const msg = m.message || {};
      const ctx = msg.extendedTextMessage?.contextInfo || msg.imageMessage?.contextInfo || msg.videoMessage?.contextInfo || msg.audioMessage?.contextInfo || msg.stickerMessage?.contextInfo || msg.documentMessage?.contextInfo || null;
      const stanzaId = ctx?.stanzaId || null;

      // ===== FIND THE REAL KEY - EXACTLY LIKE AGS DOES =====
      let targetKey = null;

      // 1. If you replied to the status, find its saved real key by stanzaId
      if (stanzaId) {
        const list = lastStatus.get(from) || [];
        const found = list.find(x => x.key?.id === stanzaId);
        if (found) targetKey = found.key;
      }
      // 2. If no reply / reply lost the key, use LAST status in this group - this is what you want
      //    You type .d in the status, bot deletes the last status it saw
      if (!targetKey) {
        const list = lastStatus.get(from) || [];
        if (list.length) targetKey = list[0].key;
      }
      // 3. If this message itself is a status
      if (!targetKey && (msg.groupStatusMessageV2 || msg.groupStatusMessage)) targetKey = m.key;

      if (!targetKey) return reply(`> ${toSC('Reply to the person status then type .d - or bot must see the status when it arrives')}`);

      // ===== SAME DELETE AS YOUR ANTIGROUPSTATUS - REAL DELETE FOR EVERYONE =====
      // Your AGS: await sock.sendMessage(group, { delete: m.key }, { groupStatus: true });
      // We do the same, with the saved real key
      let ok = false;
      try { await sock.sendMessage(from, { delete: targetKey }, { groupStatus: true }); ok = true; }
      catch (e1) {
        try { await sock.sendMessage(from, { delete: targetKey }); ok = true; }
        catch (e2) { console.log("[DELETE FAIL]", e1.message, "|", e2.message); }
      }

      if (!ok) return reply(`> ${toSC('Failed to delete. Bot must be admin and status must be fresh')}`);

      // Remove it so next .d deletes next status
      if (lastStatus.has(from)) {
        const arr = lastStatus.get(from);
        const i = arr.findIndex(x => x.key?.id === targetKey.id);
        if (i >= 0) arr.splice(i, 1);
      }

      try { await sock.sendMessage(from, { react: { text: '🗑️', key: m.key } }) } catch {}
      return; // Silent - status just disappears for everyone like AGS

    } catch (e) {
      console.log("[DELETE ERROR]", e.message)
      return // SILENT
    }
  },

  // ===== SAME CATCH AS AGS - save real m.key the second status arrives =====
  onMessage: async ({ sock, m, from }) => {
    try {
      if (!m || !m.message) return;
      if (!String(from||"").endsWith("@g.us")) return;
      const msg = m.message || {};
      const isStatus = !!(msg.groupStatusMessageV2 || msg.groupStatusMessage || msg.ephemeralMessage?.message?.groupStatusMessageV2 || m.isGroupStatus === true);
      if (!isStatus) return;
      if (!lastStatus.has(from)) lastStatus.set(from, []);
      const arr = lastStatus.get(from);
      // Don't save duplicate
      if (arr.some(x => x.key?.id === m.key?.id)) return;
      arr.unshift({ key: m.key, participant: m.key?.participant, time: Date.now() });
      if (arr.length > 10) arr.length = 10;
      console.log(`[DELETE] Saved status key ${m.key?.id} - same as AGS`);
    } catch {}
  }
};
