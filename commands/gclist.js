// Commands/gclist.js - Reply to person = list HIS groups, Reply number = link - Owner Only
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

// ✅ Get person you replied to - ALL places Baileys fit put am
function getQuotedPerson(m) {
  const ctx = m.message?.extendedTextMessage?.contextInfo
    || m.message?.imageMessage?.contextInfo
    || m.message?.videoMessage?.contextInfo
    || m.message?.stickerMessage?.contextInfo
    || m?.contextInfo || null;
  if (ctx?.participant) return { jid: ctx.participant, digits: digits(ctx.participant) };
  if (m?.quoted?.sender) return { jid: m.quoted.sender, digits: digits(m.quoted.sender) };
  if (m?.quoted?.key?.participant) return { jid: m.quoted.key.participant, digits: digits(m.quoted.key.participant) };
  if (m?.quoted?.participant) return { jid: m.quoted.participant, digits: digits(m.quoted.participant) };
  if (ctx?.quotedMessage && ctx?.participant) return { jid: ctx.participant, digits: digits(ctx.participant) };
  return null;
}

async function getLink(sock, gid) {
  try { const code = await sock.groupInviteCode(gid); if (code) return `https://chat.whatsapp.com/${code}`; } catch {}
  try { const meta = await sock.groupMetadata(gid); if (meta.inviteCode) return `https://chat.whatsapp.com/${meta.inviteCode}`; } catch {}
  return null;
}

const lists = new Map(); // ownerKey -> { list, time }

module.exports = {
  name: "gclist",
  aliases: ["grouplist", "groups"],
  desc: "Reply to person = list his groups, reply number = link - Owner only",
  category: "Group",
  ownerOnly: true,

  // ─── REPLY NUMBER HANDLER - No other file needed ───
  onMessage: async ({ sock, m, from, sender, config }) => {
    try {
      const body = (m.body || m.text || "").trim();
      if (!/^\d+$/.test(body)) return;
      if (!isAnyOwner(sock, m, sender, config || {})) return;

      const ids = getAllSenderIds(m, sender);
      let saved = null, savedKey = null;
      for (const id of ids) {
        if (lists.has(id)) { saved = lists.get(id); savedKey = id; break; }
      }
      if (!saved) return;
      if (Date.now() - saved.time > 5 * 60 * 1000) { lists.delete(savedKey); return; }

      const num = parseInt(body);
      const g = saved.list[num - 1];
      if (!g) return;

      const link = await getLink(sock, g.id);
      if (!link) return await sock.sendMessage(from, {
        text: `❌ *LINK FAILED - #${num}*\n\n🏠 *${g.name}*\n\nAsk admin to turn ON:\nGroup > Permissions > Add other members\nThen reply ${num} again.`
      }, { quoted: m });

      await sock.sendMessage(from, {
        text: `🔗 *GROUP LINK - #${num}*\n\n🏠 *${g.name}*\n👥 Members: ${g.members}\n${saved.targetName ? `👤 Person: @${saved.targetDigits}\n` : ``}\n🔗 *Link:*\n${link}`
      }, { quoted: m });
    } catch (e) { console.log("[GCLIST REPLY]", e.message); }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    if (!isAnyOwner(sock, m, sender, config)) {
      return reply("🐺 Owner only! This command is for bot owner only! 👑");
    }

    try {
      // ─── 1. WHO DID YOU REPLY TO? ───
      const target = getQuotedPerson(m);
      // Also support: .gclist 23480... (number as arg)
      let targetDigits = target?.digits || null;
      let targetJid = target?.jid || null;
      if (!targetDigits && args[0] && /^\d{7,15}$/.test(args[0]) && !/^\d{1,3}$/.test(args[0])) {
        // If first arg long number, na person number, not list number
        targetDigits = digits(args[0]);
        targetJid = targetDigits + "@s.whatsapp.net";
        args = args.slice(1); // remove person number, remaining na list number if any
      }

      const groups = await sock.groupFetchAllParticipating();
      let list = Object.values(groups).map(g => ({ id: g.id, name: g.subject || "Unknown", members: g.participants?.length || 0, participants: g.participants || [] }));

      // ─── 2. FILTER: Only groups that person dey inside ───
      let header = "";
      if (targetDigits) {
        list = list.filter(g => {
          return g.participants.some(p => {
            const pIds = getAllParticipantIds(p);
            return pIds.has(targetDigits);
          });
        });
        header = `👤 *PERSON: @${targetDigits}*\n📋 *Groups wey e dey inside - ${list.length}*\n\n`;
        if (!list.length) return reply(`❌ @${targetDigits} no dey inside any group wey bot dey.\n\nBot fit only see groups wey bot join.`, { mentions: [targetJid] });
      } else {
        header = `👥 *GROUPS I'M IN - ${list.length}*\n\nReply with number to get link\nExample: Reply *3*\n\n`;
      }

      // Save for reply-number
      const ids = getAllSenderIds(m, sender);
      const saveObj = { list, time: Date.now(), targetDigits, targetName: !!targetDigits };
      for (const id of ids) lists.set(id, saveObj);
      if (sock.user) { lists.set(digits(sock.user.id), saveObj); if (sock.user.lid) lists.set(digits(sock.user.lid), saveObj); }

      // ─── 3. Direct: .gclist 3 OR reply person + .gclist 3 ───
      const numArg = args[0];
      if (numArg && /^\d+$/.test(numArg) && !targetDigits) {
        // No person target, normal direct
        const num = parseInt(numArg);
        const g = list[num - 1];
        if (!g) return reply(`❌ No group #${num}`);
        const link = await getLink(sock, g.id);
        if (!link) return reply(`❌ Could not fetch link for ${g.name}`);
        return reply(`🔗 *GROUP LINK - #${num}*\n\n🏠 *${g.name}*\n👥 Members: ${g.members}\n\n🔗 *Link:*\n${link}`);
      }
      if (numArg && /^\d+$/.test(numArg) && targetDigits) {
        const num = parseInt(numArg);
        const g = list[num - 1];
        if (!g) return reply(`❌ No group #${num} for this person`);
        const link = await getLink(sock, g.id);
        if (!link) return reply(`❌ Could not fetch link for ${g.name}`);
        return reply(`🔗 *GROUP LINK - #${num}*\n\n🏠 *${g.name}*\n👥 Members: ${g.members}\n👤 Person: @${targetDigits}\n\n🔗 *Link:*\n${link}`, { mentions: [targetJid] });
      }

      // ─── 4. LIST 1 to END ───
      let text = header;
      list.forEach((g, i) => { text += `*${i + 1}.* ${g.name}\n   👥 ${g.members} members\n`; });
      text += `\n> Reply *1* - *${list.length}* for link`;
      if (targetDigits) text += `\n> Groups for @${targetDigits} only`;

      // If person target, mention am
      if (targetJid) return await sock.sendMessage(from, { text, mentions: [targetJid] }, { quoted: m });
      await reply(text);
    } catch (e) {
      console.log("[GCLIST ERROR]", e.message);
      await reply(`❌ Gclist error: ${e.message}`);
    }
  }
};
