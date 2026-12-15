function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

module.exports = {
  name: "requests",
  aliases: ["joinrequests", "pending", "request", "joinreq"],
  desc: "List pending join requests + reject",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.");

    // REJECT: .requests reject @user OR .requests reject all
    const action = (args[0] || "list").toLowerCase();
    if (action === "reject") {
      // Need admin - reuse accept check quickly
      const metadata = await sock.groupMetadata(chat).catch(() => null);
      let isAdmin = m?.isAdmin === true;
      if (!isAdmin && metadata) {
        const senderIds = new Set([digits(sender), digits(m?.sender), digits(m?.key?.participant)]);
        for (const p of metadata.participants) {
          if (p.admin === "admin" || p.admin === "superadmin") {
            if (senderIds.has(digits(p.id)) || senderIds.has(digits(p.lid))) isAdmin = true;
          }
        }
      }
      if (!isAdmin) return reply("⛔ Only group admins can reject requests.");
      let pending = [];
      try { pending = await sock.groupRequestParticipantsList(chat); } catch { return reply("❌ Could not load requests."); }
      if (!pending.length) return reply("✅ No pending requests.");
      const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
      let targets = [];
      if (ctx.mentionedJid?.length) targets = ctx.mentionedJid;
      else if (args[1] && args[1].toLowerCase() === "all") targets = pending.map(p => p.jid || p.id);
      else if (args[1]) {
        const d = digits(args[1]);
        const found = pending.find(p => digits(p.jid) === d);
        if (found) targets = [found.jid || found.id];
        else return reply("❌ User no dey for pending.");
      } else return reply("Usage: .requests reject @user\n.requests reject all");
      await sock.groupRequestParticipantsUpdate(chat, targets, "reject");
      return reply(`❌ Rejected ${targets.length} request(s).`);
    }

    // LIST: .requests
    let pending = [];
    try { pending = await sock.groupRequestParticipantsList(chat); } catch (e) { return reply(`❌ Could not load requests: ${e.message}\nGroup must get "Approve new participants" ON.`); }
    if (!pending.length) return reply("✅ No pending join requests.");

    const mentions = pending.map(p => p.jid || p.id).filter(Boolean);
    let msg = `📥 *PENDING JOIN REQUESTS - ${pending.length}*\n\n`;
    pending.forEach((p, i) => {
      const jid = p.jid || p.id;
      const time = p.request_method ? ` • ${p.request_method}` : "";
      msg += `${i + 1}. @${digits(jid)}${time}\n`;
    });
    msg += `\n┏━━━━━━━━━━━━━━━\n┃ .accept @user - Accept one\n┃ .accept all - Accept all\n┃ .requests reject @user - Reject one\n┃ .requests reject all - Reject all\n┗━━━━━━━━━━━━━━━`;
    return sock.sendMessage(chat, { text: msg, mentions }, { quoted: m });
  }
};
