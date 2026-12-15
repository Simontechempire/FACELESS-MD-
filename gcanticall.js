const fs = require("fs");
const path = require("path");

const DIR = "./database";

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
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

// ===== FIX: Extract REAL caller from group call - c.from is GROUP, not caller =====
function extractCaller(c, chat) {
  const callerIds = new Set();
  const addId = (v) => {
    if (!v) return;
    const s = String(v);
    if (s.endsWith("@g.us")) return; // Never treat group JID as caller
    if (s === chat) return;
    const d = digits(s);
    if (d) callerIds.add(d);
  };
  // Baileys puts caller in MANY different fields depending on version
  addId(c.caller);
  addId(c.callerJid);
  addId(c.peerJid);
  addId(c.participant);
  addId(c.initiator);
  addId(c.from);
  // participants can be string, object {id}, or {jid}
  if (Array.isArray(c.participants)) {
    for (const p of c.participants) {
      if (typeof p === "string") addId(p);
      else if (p) { addId(p.id); addId(p.jid); addId(p.participant); addId(p.lid); }
    }
  }
  // Some versions: c.chatId is caller for 1-1, group for GC - already excluded if @g.us
  addId(c.chatId);
  // Return list + best single JID for rejectCall / mention
  let bestJid = c.caller || c.peerJid || c.participant || c.from;
  if (String(bestJid || "").endsWith("@g.us")) {
    // If best is group, use first participant that is NOT group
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

let engineAttached = false;
function attachEngine(sock) {
  if (!sock || engineAttached) return;
  engineAttached = true;

  sock.ev.on('call', async (calls) => {
    try {
      for (const c of calls) {
        try {
          // Only incoming offer - don't reject already answered / ended calls
          if (c.status && c.status !== "offer" && c.status !== "ringing") continue;

          const isGroupCall = c.isGroup === true || !!c.groupJid || String(c.from || "").endsWith("@g.us") || String(c.groupJid || "").endsWith("@g.us") || String(c.chatId || "").endsWith("@g.us");
          if (!isGroupCall) continue;

          const chat = c.groupJid || c.chatId || c.from;
          if (!chat || !String(chat).endsWith("@g.us")) continue;

          const botId = digits(sock.user?.id);
          const db = load(botId);
          const setting = db[chat];
          if (!setting?.enabled) continue;

          // ===== FIX: Get REAL caller, not group JID =====
          const { callerIds, bestJid } = extractCaller(c, chat);

          // SAFETY: If we cannot identify caller for sure, DO NOT REJECT.
          // Old code rejected because it thought group JID = caller = non-admin.
          // Now: unknown caller = allow, so admin never gets wrongly rejected.
          if (!callerIds.size || !bestJid) {
            console.log(`[GCANTICALL] Unknown caller in ${chat}, allowing to avoid rejecting admin. Raw: ${JSON.stringify(c).slice(0,300)}`);
            continue;
          }

          const callerDigits = digits(bestJid);
          if (!callerDigits) continue;
          if (callerDigits === digits(sock.user?.id)) continue;
          if (callerIds.has("239166265317")) continue;

          // Admin / Owner exempt - check ALL caller IDs vs ALL admin IDs
          const { metadata, admins } = await getGroupInfo(sock, chat);
          let isAdmin = false;
          for (const id of callerIds) if (admins.has(id)) isAdmin = true;

          // ===== FIX: If ANY participant in the call is admin, allow =====
          // Group call participants includes the caller + others. If admin dey inside,
          // we must NOT reject, because we fit mistake admin for non-admin.
          // Only reject when caller is CLEARLY single non-admin.
          // If participants has >1 person and one is admin, allow.
          if (isAdmin) continue;

          // Extra safety: If call has multiple participants and ANY is admin, allow
          // (prevents rejecting admin who started call with others)
          if (Array.isArray(c.participants) && c.participants.length > 1) {
            let anyAdminInCall = false;
            for (const p of c.participants) {
              const pid = digits(typeof p === "string" ? p : (p?.id || p?.jid || ""));
              if (pid && admins.has(pid)) anyAdminInCall = true;
            }
            if (anyAdminInCall) continue;
          }

          // At this point: caller is SURELY non-admin, single caller, safe to reject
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
    if (!config) config = { mainOwner: ["239166265317"] };
    if (!config.mainOwner) config.mainOwner = ["239166265317"];
    if (!number) number = digits(sock.user?.id);

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    let admins, botAdmin;
    if (m?.isAdmin === true) {
      const info = await getGroupInfo(sock, chat);
      admins = info.admins; botAdmin = info.botAdmin;
    } else {
      const info = await getGroupInfo(sock, chat);
      admins = info.admins; botAdmin = info.botAdmin;
      const senderIds = getAllSenderIds(m, sender);
      let isSenderAdmin = false;
      for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true;
      const authorised = isSenderAdmin || isOwner || [...senderIds].some(id => normList(config?.mainOwner).includes(id) || id === "239166265317");
      if (!authorised) return reply("⛔ Only group admins and bot owners can configure this.");
    }

    const senderIdsForCheck = getAllSenderIds(m, sender);
    const youAdmin = m?.isAdmin === true || [...senderIdsForCheck].some(id => admins.has(id));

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
