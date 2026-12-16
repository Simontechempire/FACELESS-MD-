const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "database");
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

function resolveBotId(sock, extra) {
  return digits(sock?.user?.id) || digits(sock?.sessionBotId) || digits(extra?.botId) || digits(extra?.number) || digits(extra?.config?.botId);
}

async function isAdmin(sock, groupJid, senderJid) {
  try {
    const meta = await sock.groupMetadata(groupJid);
    const senderDigits = digits(senderJid);
    const p = meta.participants.find(x =>
      digits(x.id) === senderDigits ||
      digits(x.phoneNumber) === senderDigits ||
      digits(x.lid) === senderDigits
    );
    return !!(p && (p.admin === "admin" || p.admin === "superadmin"));
  } catch { return false; }
}

function unwrap(msg) {
  if (!msg || typeof msg !== "object") return null;
  let cur = msg, depth = 0;
  while (cur && depth < 8) {
    if (cur.ephemeralMessage?.message) { cur = cur.ephemeralMessage.message; depth++; continue; }
    if (cur.viewOnceMessage?.message) { cur = cur.viewOnceMessage.message; depth++; continue; }
    if (cur.viewOnceMessageV2?.message) { cur = cur.viewOnceMessageV2.message; depth++; continue; }
    if (cur.viewOnceMessageV2Extension?.message) { cur = cur.viewOnceMessageV2Extension.message; depth++; continue; }
    if (cur.editedMessage?.message) { cur = cur.editedMessage.message; depth++; continue; }
    if (cur.documentWithCaptionMessage?.message) { cur = cur.documentWithCaptionMessage.message; depth++; continue; }
    if (cur.deviceSentMessage?.message) { cur = cur.deviceSentMessage.message; depth++; continue; }
    break;
  }
  return cur;
}

function hasGroupStatusContext(inner) {
  if (!inner || typeof inner !== "object") return false;
  for (const key of Object.keys(inner)) {
    const val = inner[key];
    if (val && typeof val === "object" && val.contextInfo?.isGroupStatus) return true;
  }
  return false;
}

function parseStatus(m) {
  if (!m) return null;
  const inner = unwrap(m.message || {});
  if (!inner) return null;
  const remoteJid = m.key?.remoteJid;

  if (inner.groupStatusMentionMessage) {
    const g = inner.groupStatusMentionMessage;
    const target = g.groupJid || g.groupjid || g.message?.groupJid || remoteJid;
    if (target && String(target).endsWith("@g.us")) {
      return { kind: "mention", target, groupStatus: false };
    }
    return null;
  }

  const isGroupStatus =
    m.isGroupStatus === true ||
    !!inner.groupStatusMessageV2 ||
    !!inner.groupStatusMessage ||
    hasGroupStatusContext(inner) ||
    hasGroupStatusContext(unwrap(inner.groupStatusMessageV2?.message || inner.groupStatusMessage?.message || {}));

  if (isGroupStatus && remoteJid && String(remoteJid).endsWith("@g.us")) {
    return { kind: "groupStatus", target: remoteJid, groupStatus: true };
  }

  if (inner.statusMentionMessage) {
    return { kind: "privateMention", target: null, groupStatus: false };
  }

  return null;
}

function isEnabledFor(sock, targetGroup, extra) {
  const botId = resolveBotId(sock, extra);
  if (!botId) return { enabled: false, botId };
  const db = load(botId);
  const s = db[targetGroup];
  return { enabled: !!(s?.enabled && s.mode === "delete"), botId };
}

async function tryDelete(sock, m, parsed, extra) {
  const target = parsed.target;
  if (!target || !String(target).endsWith("@g.us")) return;
  if (m.key?.fromMe) return;

  const { enabled, botId } = isEnabledFor(sock, target, extra);
  if (!enabled) {
    if (DEBUG) console.log(`[AGS] ${parsed.kind} in ${target} but OFF for bot ${botId} - skipping`);
    return;
  }

  // ✅ FIX 1: Rebuild key with GROUP as remoteJid, keep original id + participant
  // WhatsApp needs: remoteJid = group, participant = poster, id = original id
  const deleteKey = {
    remoteJid: target,
    fromMe: false,
    id: m.key?.id,
    participant: m.key?.participant || m.key?.remoteJid,
  };
  // Keep participantJid if Baileys version uses it
  if (m.key?.participantJid) deleteKey.participantJid = m.key.participantJid;
  if (m.key?.participantAlt) deleteKey.participantAlt = m.key.participantAlt;

  console.log(`[AGS] ${parsed.kind} detected in ${target} from ${deleteKey.participant} id=${deleteKey.id} origRemote=${m.key?.remoteJid} - deleting`);

  // ✅ FIX 2: groupStatus goes in 3rd arg (options), NOT inside content
  const attempts = parsed.groupStatus
    ? [
        { content: { delete: deleteKey }, opts: { groupStatus: true } },
        { content: { delete: deleteKey }, opts: {} },
        { content: { delete: m.key }, opts: {} },
      ]
    : [
        { content: { delete: deleteKey }, opts: {} },
        { content: { delete: m.key }, opts: {} },
        { content: { delete: deleteKey }, opts: { groupStatus: true } },
      ];

  let lastError = null;
  for (const a of attempts) {
    try {
      await sock.sendMessage(target, a.content, a.opts);
      console.log(`[AGS] Deleted ${parsed.kind} in ${target} with opts=${JSON.stringify(a.opts)}`);
      return;
    } catch (e) { lastError = e; }
  }
  console.log(`[AGS] DELETE FAIL in ${target}:`, lastError?.message);
}

function attach(sock) {
  if (!sock || sock._agsAttached) return;
  sock._agsAttached = true;
  // ✅ FIX 3: Do NOT filter by type - status can arrive as notify OR append
  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      for (const m of messages || []) {
        if (!m) continue;
        if (DEBUG) {
          const inner = unwrap(m.message || {});
          console.log(`[AGS DEBUG] from=${m.key?.remoteJid} participant=${m.key?.participant} id=${m.key?.id} isGroupStatus=${m.isGroupStatus} types=${inner ? Object.keys(inner).join(",") : "none"} stub=${m.messageStubType}`);
        }
        const parsed = parseStatus(m);
        if (!parsed || parsed.kind === "privateMention") continue;
        await tryDelete(sock, m, parsed, {});
      }
    } catch (e) { console.log("[AGS EV]", e.message); }
  });
  console.log("[AGS] Listener attached");
}

module.exports = {
  name: "antigroupstatus",
  aliases: ["ags", "groupstatusguard"],
  description: "Delete group status mentions + group statuses",
  attachEngine: attach,
  attach,

  onMessage: async ({ sock, m }) => {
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

      const myBotId = resolveBotId(sock, { botId, number, config });
      if (!myBotId) return reply("❌ ʙᴏᴛ ɪᴅᴇɴᴛɪᴛʏ ᴜɴᴀᴠᴀɪʟᴀʙʟᴇ.");

      const admin = await isAdmin(sock, chat, senderJid || sender);
      if (!admin && !isOwner && !isSessionOwner) return reply("⛔ ᴏɴʟʏ ɢʀᴏᴜᴘ ᴀᴅᴍɪɴs ᴀɴᴅ ʙᴏᴛ ᴏᴡɴᴇʀs ᴄᴀɴ ᴄᴏɴғɪɢᴜʀᴇ ᴛʜɪs.");

      const db = load(myBotId);
      const action = (args[0] || "status").toLowerCase();
      const mode = (args[1] || "").toLowerCase();

      if (action === "debug") {
        DEBUG = mode !== "off";
        return reply(`🛡️ ᴀɴᴛɪɢʀᴏᴜᴘsᴛᴀᴛᴜs ᴅᴇʙᴜɢ ${DEBUG ? "ᴏɴ - check logs on next status" : "ᴏғғ"}`);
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
