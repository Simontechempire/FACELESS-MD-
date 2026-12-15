const fs = require("fs");
const path = require("path");

const DIR = "./database";
let DEBUG = false;

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getFile(botId) { return path.join(DIR, `antigroupstatus_${digits(botId)}.json`); }
function load(botId) {
  try {
    const f = getFile(botId);
    if (!fs.existsSync(f)) return {};
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch { return {}; }
}
function save(botId, data) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

async function isAdmin(sock, groupJid, senderJid) {
  try {
    const meta = await sock.groupMetadata(groupJid);
    const p = meta.participants.find(x => digits(x.id) === digits(senderJid));
    return p && (p.admin === "admin" || p.admin === "superadmin");
  } catch { return false; }
}

// ✅ Unwrap ALL wrappers Baileys uses - ephemeral / viewOnce / edited / album
function unwrap(msg) {
  if (!msg || typeof msg !== "object") return null;
  let cur = msg, depth = 0;
  while (cur && depth < 6) {
    if (cur.ephemeralMessage?.message) { cur = cur.ephemeralMessage.message; depth++; continue; }
    if (cur.viewOnceMessage?.message) { cur = cur.viewOnceMessage.message; depth++; continue; }
    if (cur.viewOnceMessageV2?.message) { cur = cur.viewOnceMessageV2.message; depth++; continue; }
    if (cur.editedMessage?.message) { cur = cur.editedMessage.message; depth++; continue; }
    if (cur.documentWithCaptionMessage?.message) { cur = cur.documentWithCaptionMessage.message; depth++; continue; }
    break;
  }
  return cur;
}

// ✅ REAL Baileys format - from docs
// groupStatusMentionMessage = { groupJid, statusMessageId, statusMessage? }
// groupStatusMessageV2 = status posted INSIDE group, statusKind = 'group'
function parseStatus(m) {
  if (!m) return null;
  const inner = unwrap(m.message || {});
  if (!inner) return null;

  // 1️⃣ Group mentioned in a normal Status -> notice IN group chat
  if (inner.groupStatusMentionMessage) {
    const g = inner.groupStatusMentionMessage;
    const target = g.groupJid || g.groupjid || m.key?.remoteJid;
    return { kind: "mention", target, deleteOpts: {} };
  }

  // 2️⃣ Group Status posted INSIDE group -> needs groupStatus:true to delete
  if (inner.groupStatusMessageV2 || inner.groupStatusMessage || m.statusKind === "group") {
    const target = m.key?.remoteJid;
    if (target && String(target).endsWith("@g.us")) {
      return { kind: "groupStatus", target, deleteOpts: { groupStatus: true } };
    }
  }

  // 3️⃣ Private status mention - ignore for groups, but log in debug
  if (inner.statusMentionMessage) {
    return { kind: "privateMention", target: null, deleteOpts: {} };
  }

  return null;
}

function getBotIds(sock, extra) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sock?.sessionBotId); add(sock?.user?.id); add(sock?.user?.lid);
  add(extra?.botId); add(extra?.number); add(extra?.config?.botId);
  return [...ids];
}

function isEnabledFor(sock, targetGroup, extra) {
  for (const id of getBotIds(sock, extra)) {
    const db = load(id);
    const s = db[targetGroup];
    if (s?.enabled && s.mode === "delete") return { enabled: true, botId: id };
  }
  return { enabled: false };
}

async function tryDelete(sock, m, parsed, extra) {
  const target = parsed.target;
  if (!target || !String(target).endsWith("@g.us")) return;
  if (m.key?.fromMe) return;

  const { enabled } = isEnabledFor(sock, target, extra);
  if (!enabled) {
    if (DEBUG) console.log(`[AGS] ${parsed.kind} in ${target} but OFF - skipping`);
    return;
  }

  console.log(`[AGS] ${parsed.kind} detected in ${target} from ${m.key?.participant || m.key?.remoteJid} - deleting`);
  try {
    // ✅ Real delete: same key that arrived in the group, same group JID
    await sock.sendMessage(target, { delete: m.key }, parsed.deleteOpts);
    console.log(`[AGS] Deleted ✅ ${parsed.kind} in ${target}`);
  } catch (e) {
    // Retry without groupStatus flag, then with it - WhatsApp is picky
    try {
      const retryOpts = parsed.deleteOpts.groupStatus ? {} : { groupStatus: true };
      await sock.sendMessage(target, { delete: m.key }, retryOpts);
      console.log(`[AGS] Deleted on retry ✅`);
    } catch (e2) {
      console.log(`[AGS] DELETE FAIL in ${target}:`, e2.message, "| first:", e.message);
    }
  }
}

// ✅ SELF-ATTACH - sees messages BEFORE sessionManager filters status@broadcast
function attach(sock) {
  if (!sock || sock._agsAttached) return;
  sock._agsAttached = true;
  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      for (const m of messages || []) {
        if (!m) continue;
        if (DEBUG) {
          const inner = unwrap(m.message || {});
          console.log(`[AGS DEBUG] from=${m.key?.remoteJid} participant=${m.key?.participant} statusKind=${m.statusKind} types=${inner ? Object.keys(inner).join(",") : "none"} stub=${m.messageStubType}`);
        }
        const parsed = parseStatus(m);
        if (!parsed) continue;
        if (parsed.kind === "privateMention") continue;
        await tryDelete(sock, m, parsed, {});
      }
    } catch (e) { console.log("[AGS EV]", e.message); }
  });
  console.log("[AGS] Listener attached ✅");
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard"],
  description: "Delete group status mentions + group statuses",
  attachEngine: attach,

  onMessage: async ({ sock, m, from }) => {
    try {
      attach(sock);
      const parsed = parseStatus(m);
      if (parsed && parsed.kind !== "privateMention") await tryDelete(sock, m, parsed, {});
    } catch {}
  },

  execute: async ({ sock, m, from, sender, senderJid, args, number, botId, isOwner, isSessionOwner, config, reply }) => {
    try {
      attach(sock);
      const chat = from || m.key?.remoteJid;
      const isGroup = String(chat || "").endsWith("@g.us");
      if (!isGroup) return reply("❌ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ ᴡᴏʀᴋs ɪɴsɪᴅᴇ ɢʀᴏᴜᴘs ᴏɴʟʏ.");

      const myBotId = digits(botId || number || config?.botId || sock?.sessionBotId);
      if (!myBotId) return reply("❌ ʙᴏᴛ ɪᴅᴇɴᴛɪᴛʏ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ.");

      const admin = await isAdmin(sock, chat, senderJid || sender);
      if (!admin && !isOwner && !isSessionOwner) return reply("⛔ ᴏɴʟʏ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴs ᴀɴᴅ ʙᴏᴛ ᴏᴡɴᴇʀs ᴄᴀɴ ᴄᴏɴғɪɢᴜʀᴇ ᴛʜɪs.");

      const db = load(myBotId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      if (action === "debug") {
        DEBUG = mode !== "off";
        return reply(`🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʙᴜɢ ${DEBUG ? "ᴏɴ - check Render logs on next status" : "ᴏғғ"}`);
      }

      if (action === "on") {
        if (!mode) return reply("❌ ᴄʜᴏᴏsᴇ ᴀ ᴍᴏᴅᴇ.\n\n.antigroupstatus on delete");
        if (mode !== "delete") return reply("❌ ᴏɴʟʏ ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ɪs ʙᴇɪɴɢ ᴛᴇsᴛᴇᴅ.");
        db[chat] = { enabled: true, mode: "delete" };
        save(myBotId, db);
        return reply("🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʟᴇᴛᴇ ᴍᴏᴅᴇ ᴇɴᴀʙʟᴇᴅ.");
      }

      if (action === "off") {
        db[chat] = { enabled: false, mode: db[chat]?.mode || "delete" };
        save(myBotId, db);
        return reply("❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅɪsᴀʙʟᴇᴅ.");
      }

      if (action === "status") {
        const setting = db[chat] || {};
        return reply(
          "🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs\n\n" +
          `sᴛᴀᴛᴜs: ${setting.enabled ? "✅ ᴏɴ" : "❌ ᴏғғ"}\n` +
          `ᴍᴏᴅᴇ: ${setting.mode || "ɴᴏᴛ sᴇʟᴇᴄᴛᴇᴅ"}\n\n` +
          ".antigroupstatus on delete\n.antigroupstatus off\n.antigroupstatus status\n.antigroupstatus debug on"
        );
      }

      return reply("❌ ᴜsᴇ: .antigroupstatus on delete, off, or status");
    } catch (e) {
      console.error("[AGS COMMAND]", e);
      try { return reply("❌ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴄᴏᴍᴍᴀɴᴅ ғᴀɪʟᴇᴅ."); } catch {}
    }
  }
};
