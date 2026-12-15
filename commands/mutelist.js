const fs = require("fs");
const path = require("path");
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
  name: "mutelist",
  aliases: ["listmute", "muted"],
  desc: "List muted members",
  category: "Group",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.");

    // FIX: Admin check - LID safe, crash safe
    let admins = new Set();
    let metadata = null;
    try {
      metadata = await sock.groupMetadata(chat);
      for (const p of metadata.participants) {
        if (p.admin === "admin" || p.admin === "superadmin") {
          for (const id of getAllParticipantIds(p)) admins.add(id);
        }
      }
    } catch {}
    const senderIds = getAllSenderIds(m, sender);
    let isSenderAdmin = false;
    if (m?.isAdmin === true) isSenderAdmin = true;
    else { for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true; }
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) return reply("⛔ Admins and bot owners only.");

    // FIX: Use correct file - mute_<botId>.json, not mute_.json
    const botId = digits(sock.user?.id);
    const file = path.join("./database", `mute_${botId}.json`);
    let db = {};
    try { if (fs.existsSync(file)) db = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
    const muted = db[chat] || {};
    let keys = Object.keys(muted);

    // FIX: Clean expired mutes - so list no show people wey don auto-unmute
    let changed = false;
    for (const k of [...keys]) {
      const e = muted[k];
      if (e?.expires && Date.now() > e.expires) { delete muted[k]; changed = true; }
    }
    if (changed) {
      db[chat] = muted;
      try { fs.writeFileSync(file, JSON.stringify(db, null, 2)); } catch {}
      keys = Object.keys(muted);
    }
    if (!keys.length) return reply("🔊 No muted members in this group.");

    // FIX: Mentions - use REAL JID from group, not k + @s.whatsapp.net
    const mentions = [];
    const list = keys.map((k, i) => {
      const p = metadata?.participants?.find(x => getAllParticipantIds(x).has(k));
      const realJid = p?.id || (k + "@s.whatsapp.net");
      mentions.push(realJid);
      const e = muted[k];
      let left = "";
      if (e.expires) {
        const mins = Math.max(0, Math.ceil((e.expires - Date.now()) / 60000));
        left = mins >= 60 ? ` - ${Math.floor(mins / 60)}h ${mins % 60}m left` : ` - ${mins}m left`;
      } else left = " - Permanent";
      return `┃ ├╼⟡ ${i + 1}. @${k} - ${e.duration || "permanent"} - ${e.reason || ""}${left} - by @${e.mutedBy || "?"}`;
    }).join("\n");

    await sock.sendMessage(chat, {
      text: `┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTED LIST (${keys.length})*\n┃\n┗━━━━━━━━━━━━━━━━━❍\n${list}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Use .unmute @user to unmute\n┗━━━━━━━━━━━━━━━━━❍`,
      mentions
    }, { quoted: m });
  }
};
