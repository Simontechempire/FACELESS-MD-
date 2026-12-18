// .gclist - Reply Number = Real Link - Owner Only, No Hardcoded Number
// Uses your grouplink owner-check method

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

const lists = new Map(); // ownerKey -> { list, time, config }

module.exports = {
  name: "gclist",
  aliases: ["grouplist", "groups"],
  desc: "List groups + reply number = link - Owner only",
  category: "Group",
  ownerOnly: true,

  // ─── REPLY HANDLER - No other file needed ───
  onMessage: async ({ sock, m, from, sender, config }) => {
    try {
      const body = (m.body || m.text || "").trim();
      if (!/^\d+$/.test(body)) return;
      // ✅ OWNER CHECK - No hardcoded number, uses your method
      if (!isAnyOwner(sock, m, sender, config || {})) return;

      // Find list by sender ids (LID safe)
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

      let link = null;
      try { const code = await sock.groupInviteCode(g.id); if (code) link = `https://chat.whatsapp.com/${code}`; } catch {}
      if (!link) {
        try { const meta = await sock.groupMetadata(g.id); if (meta.inviteCode) link = `https://chat.whatsapp.com/${meta.inviteCode}`; } catch {}
      }
      if (!link) return await sock.sendMessage(from, {
        text: `❌ *LINK FAILED - #${num}*\n\n🏠 *${g.name}*\n\nAsk admin to turn ON:\nGroup > Permissions > Add other members\nThen reply ${num} again.`
      }, { quoted: m });

      await sock.sendMessage(from, {
        text: `🔗 *GROUP LINK - #${num}*\n\n🏠 *${g.name}*\n👥 Members: ${g.members}\n\n🔗 *Link:*\n${link}`
      }, { quoted: m });
    } catch (e) { console.log("[GCLIST REPLY]", e.message); }
  },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    // ✅ OWNER ONLY - No hardcoded number
    if (!isAnyOwner(sock, m, sender, config)) {
      return reply("🐺 Owner only! This command is for bot owner only! 👑");
    }

    try {
      const groups = await sock.groupFetchAllParticipating();
      const list = Object.values(groups).map(g => ({ id: g.id, name: g.subject || "Unknown", members: g.participants?.length || 0 }));
      if (!list.length) return reply("❌ Bot is not in any group.");

      // Save by ALL sender ids - LID safe
      const ids = getAllSenderIds(m, sender);
      for (const id of ids) lists.set(id, { list, time: Date.now() });
      // Also save by paired owner id so reply works even if LID changes
      if (sock.user) { lists.set(digits(sock.user.id), { list, time: Date.now() }); if (sock.user.lid) lists.set(digits(sock.user.lid), { list, time: Date.now() }); }

      // Direct: .gclist 3
      if (args[0] && /^\d+$/.test(args[0])) {
        const num = parseInt(args[0]);
        const g = list[num - 1];
        if (!g) return reply(`❌ No group #${num}`);
        let link = null;
        try { const code = await sock.groupInviteCode(g.id); if (code) link = `https://chat.whatsapp.com/${code}`; } catch {}
        if (!link) return reply(`❌ Could not fetch link for ${g.name}`);
        return reply(`🔗 *GROUP LINK - #${num}*\n\n🏠 *${g.name}*\n👥 Members: ${g.members}\n\n🔗 *Link:*\n${link}`);
      }

      let text = `👥 *GROUPS I'M IN - ${list.length}*\n\nReply with number to get link\nExample: Reply *3*\n\n`;
      list.forEach((g, i) => { text += `*${i + 1}.* ${g.name}\n   👥 ${g.members} members\n`; });
      text += `\n> Reply *1* - *${list.length}* for link`;
      await reply(text);
    } catch (e) {
      console.log("[GCLIST ERROR]", e.message);
      await reply(`❌ Gclist error: ${e.message}`);
    }
  }
};
