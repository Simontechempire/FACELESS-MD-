function toSC(s) {
  const mp = { a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ' };
  return String(s).toLowerCase().split('').map(c => mp[c] || c).join('');
}
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

module.exports = {
  name: 'kickall',
  aliases: ['removeall', 'nuke'],
  desc: 'Remove all group members except protected admins and bot - Main Owner only + confirm',
  category: 'Owner',
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    try {
      // FIX: Kickall na DANGEROUS - Main Owner ONLY. Paired + Group Admin NO fit.
      // Because e fit wipe full group.
      const senderIds = getAllSenderIds(m, sender);
      if (!isMainOwner(senderIds, config) && !m?.isMainOwner) {
        return await reply(`🔐 ${toSC('main owner only - kickall is dangerous')}`);
      }
      if (!from || !from.endsWith('@g.us')) return await reply(`❌ ${toSC('use in group')}`);

      const sub = (args[0] || "").toLowerCase();

      // ===== STEP 2: .kickall confirm - REAL KICK =====
      if (sub === "confirm") {
        sock._kickallPending ??= new Map();
        const pending = sock._kickallPending.get(from);
        if (!pending) return await reply(`❌ ${toSC('no pending kickall')}\n${toSC('type .kickall first')}`);
        // Only same Main Owner wey start am fit confirm
        if (pending.ownerDigits !== [...senderIds][0] && !isMainOwner(senderIds, config)) {
          // Allow any Main Owner to confirm, but check main
          if (!isMainOwner(senderIds, config)) return await reply(`🔐 ${toSC('only main owner can confirm')}`);
        }
        const targets = pending.targets;
        sock._kickallPending.delete(from);
        await reply(`⚠️ ${toSC('kicking')} ${targets.length} ${toSC('members...')}\n${toSC('this go take small time')}`);
        let kicked = 0; let failed = 0;
        // Kick in batches of 5, with delay to avoid WhatsApp rate limit
        for (let i = 0; i < targets.length; i += 5) {
          const batch = targets.slice(i, i + 5);
          for (const jid of batch) {
            try { await sock.groupParticipantsUpdate(from, [jid], "remove"); kicked++; } catch (e) { failed++; console.log("[KICKALL FAIL]", jid, e.message); }
          }
          if (i + 5 < targets.length) await new Promise(r => setTimeout(r, 2000));
        }
        return await reply(`✅ ${toSC('kickall done')}\n👢 ${toSC('kicked')}: ${kicked}\n❌ ${toSC('failed')}: ${failed}`);
      }

      // ===== STEP 1: .kickall - Show confirmation =====
      const metadata = await sock.groupMetadata(from);
      // FIX: Bot admin - LID safe, check ALL bot IDs
      const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
      if (sock.user?.id) botIds.add(String(sock.user.id).split(":")[0].split("@")[0]);
      let botIsAdmin = false;
      for (const p of metadata.participants) {
        if (p.admin === "admin" || p.admin === "superadmin") {
          const pIds = getAllParticipantIds(p);
          for (const b of botIds) if (b && pIds.has(b)) botIsAdmin = true;
        }
      }
      if (!botIsAdmin) return await reply(`❌ ${toSC('bot must be group admin')}`);

      const ownerDigitsSet = new Set([...(config?.mainOwner || []).map(digits), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean));
      const targets = metadata.participants.filter(p => {
        const pIds = getAllParticipantIds(p);
        // Protect bot
        for (const b of botIds) if (b && pIds.has(b)) return false;
        // Protect Main Owner(s)
        for (const id of pIds) if (ownerDigitsSet.has(id)) return false;
        // Protect Paired Owner
        for (const id of pIds) if (isPairedOwner(sock, new Set([id]))) return false;
        // Protect ALL admins + creator
        if (p.admin === "admin" || p.admin === "superadmin") return false;
        return true;
      }).map(p => p.id);

      if (!targets.length) return await reply(`ℹ️ ${toSC('no eligible members found')}\n${toSC('only admins and bot dey group')}`);

      await reply(
        `⚠️ ${toSC('kickall confirmation')}\n\n` +
        `👥 ${toSC('eligible members')}: ${targets.length}\n` +
        `🛡️ ${toSC('admins, creator, bot, main + paired owner protected')}\n\n` +
        `${toSC('to proceed, type')} .kickall confirm\n` +
        `${toSC('to cancel, type')} .kickall cancel`
      );
      sock._kickallPending ??= new Map();
      sock._kickallPending.set(from, { targets, ownerDigits: [...senderIds][0], time: Date.now() });
    } catch (err) {
      console.error('[KICKALL ERROR]', err);
      await reply(`❌ ${toSC('kickall error')}\n${err.message}`);
    }
  }
};
