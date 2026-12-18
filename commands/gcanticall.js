// Commands/gcanticall.js - .gcanticall on / off / status - No Hardcoded Number
const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  add(m?.from); add(m?.participant);
  return ids;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}

function getFile(botId) { return path.join(DIR, `gcanticall_${botId}.json`); }
function load(botId) {
  try {
    const file = getFile(botId);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return {}; }
}
function save(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

async function getGroupInfo(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    let botAdmin = false;
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of pIds) admins.add(id);
        for (const pid of pIds) if (botIds.has(pid)) botAdmin = true;
      }
    }
    return { metadata, admins, botAdmin };
  } catch { return { metadata: null, admins: new Set(), botAdmin: false }; }
}

// ─── OWNER CHECK - Same as mode.js, no hardcoded number ───
function isMainOwner(ids, config) {
  const list = [...(config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

function extractCaller(c, chat) {
  const callerIds = new Set();
  const addId = (v) => {
    if (!v) return;
    const s = String(v);
    if (s.endsWith("@g.us")) return;
    if (s === chat) return;
    const d = digits(s);
    if (d) callerIds.add(d);
  };
  addId(c.caller); addId(c.callerJid); addId(c.peerJid); addId(c.participant); addId(c.initiator); addId(c.from);
  if (Array.isArray(c.participants)) {
    for (const p of c.participants) {
      if (typeof p === "string") addId(p);
      else if (p) { addId(p.id); addId(p.jid); addId(p.participant); addId(p.lid); }
    }
  }
  addId(c.chatId);
  let bestJid = c.caller || c.peerJid || c.participant || c.from;
  if (String(bestJid || "").endsWith("@g.us")) {
    if (Array.isArray(c.participants)) {
      for (const p of c.participants) {
        const cand = typeof p === "string" ? p : (p?.id || p?.jid);
        if (cand && !String(cand).endsWith("@g.us")) { bestJid = cand; break; }
      }
    }
    if (String(bestJid || "").endsWith("@g.us")) bestJid = null;
  }
  return { callerIds, bestJid };
}

// ✅ FIX: per-sock, not global boolean
const attachedSocks = new WeakSet();
function attachEngine(sock) {
  if (!sock || attachedSocks.has(sock)) return;
  attachedSocks.add(sock);

  sock.ev.on('call', async (calls) => {
    try {
      for (const c of calls) {
        try {
          if (c.status && c.status !== "offer" && c.status !== "ringing") continue;
          const isGroupCall = c.isGroup === true || !!c.groupJid || String(c.from || "").endsWith("@g.us") || String(c.groupJid || "").endsWith("@g.us") || String(c.chatId || "").endsWith("@g.us");
          if (!isGroupCall) continue;
          const chat = c.groupJid || c.chatId || c.from;
          if (!chat || !String(chat).endsWith("@g.us")) continue;

          const botId = digits(sock.user?.id);
          const db = load(botId);
          const setting = db[chat];
          if (!setting?.enabled) continue;

          const { callerIds, bestJid } = extractCaller(c, chat);
          if (!callerIds.size || !bestJid) continue;

          const callerDigits = digits(bestJid);
          if (!callerDigits) continue;
          if (callerDigits === digits(sock.user?.id)) continue;

          const { metadata, admins } = await getGroupInfo(sock, chat);
          let isAdmin = false;
          for (const id of callerIds) if (admins.has(id)) isAdmin = true;
          if (isAdmin) continue;

          // Bot owner exempt too - no hardcoded number
          const ownerList = [...(global.config?.mainOwner || []), process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || ""].map(digits).filter(Boolean);
          if (callerIds.has(digits(sock.user?.id))) continue;
          let isOwnerCaller = false;
          for (const id of callerIds) if (ownerList.includes(id)) isOwnerCaller = true;
          if (isOwnerCaller) continue;

          if (Array.isArray(c.participants) && c.participants.length > 1) {
            let anyAdminInCall = false;
            for (const p of c.participants) {
              const pid = digits(typeof p === "string" ? p : (p?.id || p?.jid || ""));
              if (pid && admins.has(pid)) anyAdminInCall = true;
            }
            if (anyAdminInCall) continue;
          }

          try {
            await sock.rejectCall(c.id, bestJid);
            console.log(`[GCANTICALL] Rejected group call from ${callerDigits} in ${chat}`);
          } catch (e) {
            try { await sock.rejectCall(c.id, callerDigits + "@s.whatsapp.net"); } catch (e2) { console.log(`[GCANTICALL-REJECT-FAIL] ${e2.message}`); }
          }

          const offenderP = metadata?.participants?.find(p => {
            const pIds = getAllParticipantIds(p);
            for (const id of callerIds) if (pIds.has(id)) return true;
            return false;
          });
          const offenderJid = offenderP?.id || bestJid;

          await sock.sendMessage(chat, {
            text: `🚫 @${callerDigits} calling the group is not allowed.`,
            mentions: [offenderJid]
          }).catch(()=>{});

        } catch (e) { console.log(`[GCANTICALL] ${e.message}`); }
      }
    } catch {}
  });

  console.log(`✅ GCANTICALL ENGINE ATTACHED - real group call reject active`);
}

module.exports = {
  name: "gcanticall",
  aliases: ["anticallgc", "groupanticall", "nogccall"],
  desc: "Anti group call - reject non-admin group calls + warn",
  category: "Group",
  ownerOnly: false,
  attachEngine,
  onMessage: async (a, b) => { try { const sock = a?.sock || a; if (sock) attachEngine(sock); } catch {} },

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) {
      ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a);
    } else {
      sock = a; m = b; const ctx = c || {};
      args = ctx.args || []; from = ctx.from || m?.chat || m?.from;
      sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner;
      config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number;
    }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    if (!number) number = digits(sock.user?.id);

    // Attach engine on first use too
    attachEngine(sock);

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const info = await getGroupInfo(sock, chat);
    const admins = info.admins; const botAdmin = info.botAdmin;
    const senderIds = getAllSenderIds(m, sender);
    let isSenderAdmin = false;
    for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true;
    const authorised = isSenderAdmin || isAnyOwner(sock, m, sender, config) || isOwner;
    if (!authorised) return reply("⛔ Only group admins and bot owners can configure this.");

    const youAdmin = m?.isAdmin === true || [...senderIds].some(id => admins.has(id));
    const botId = digits(number);
    const db = load(botId);
    if (!db[chat]) db[chat] = { enabled: false };
    const action = (args[0] || "status").toLowerCase();

    if (action === "on") {
      db[chat].enabled = true; save(botId, db);
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📵 *GC ANTICALL ON*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Non-admin group calls will be rejected\n┃ ├╼⟡ Caller will be warned: "calling the group is not allowed"\n┃ ├╼⟡ Admins exempt ✅\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    if (action === "off") {
      db[chat].enabled = false; save(botId, db);
      return reply("❌ GC Anticall disabled. Group calls allowed for all.");
    }
    if (action === "status") {
      const s = db[chat] || {};
      return reply(`┏━━━━━━━━━━━━━━━━━❍\n┃ 📵 *GC ANTICALL*\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ Status: ${s.enabled ? "✅ ON" : "❌ OFF"}\n┃ ├╼⟡ Bot Admin: ${botAdmin ? "YES ✅" : "NO ❌"}\n┃ ├╼⟡ You Admin: ${youAdmin ? "YES ✅" : "NO ❌"}\n┗━━━━━━━━━━━━━━━━━❍\n┃ ╼⟡ .gcanticall on\n┃ ├╼⟡ .gcanticall off\n┃ ├╼⟡ .gcanticall status\n┗━━━━━━━━━━━━━━━━━❍`);
    }
    return reply("❌ Use: .gcanticall on / off / status");
  }
};
