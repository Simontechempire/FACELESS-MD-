// Commands/boomspam.js - ONE FILE - .boom + .spam + .hidetag - ONLY BOT OWNER (paired person)
const config = require("../config");

async function reply(sock, msg, text) {
  await sock.sendMessage(msg.key.remoteJid, { text }, { quoted: msg });
}

function cleanNum(jid) { return String(jid || "").split("@")[0].split(":")[0].replace(/[^0-9]/g, ""); }

// ONLY Bot Owner = person who paired this session. NOT group admin, NOT public, NOT sudo.
function isBotOwner(sock, msg) {
  if (msg.key.fromMe) return true;
  const sender = cleanNum(msg.key.participant || msg.key.remoteJid || "");
  if (!sender) return false;
  if (sock) {
    if (sock._sessionOwner && cleanNum(sock._sessionOwner) === sender) return true;
    if (sock._sessionId && cleanNum(sock._sessionId) === sender) return true;
    if (sock.user?.id && cleanNum(sock.user.id) === sender) return true;
  }
  return false;
}

let lastBoom = 0;

async function doBoomSpam(sock, msg, args) {
  const jid = msg.key.remoteJid;
  if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");

  // REMOVED group admin check. REPLACED with Bot Owner only.
  if (!isBotOwner(sock, msg)) return reply(sock, msg, "❌ Only Bot Owner can use this");

  // .boom 5 hello - MAX 5, 1 MIN DELAY
  const count = parseInt(args[0]);
  if (!count || isNaN(count)) return reply(sock, msg, "Usage:\n.boom 5 hello\n.spam 5 hello");
  if (count < 1) return reply(sock, msg, "❌ Count must be 1 or more");
  if (count > 5) return reply(sock, msg, "❌ Max is 5. Use .boom 5 hello");

  const text = args.slice(1).join(" ");
  if (!text) return reply(sock, msg, "Usage:\n.boom 5 hello\n.spam 5 hello");

  // COOLDOWN - 1 min between uses
  const now = Date.now();
  if (now - lastBoom < 60000) return reply(sock, msg, `⏳ Wait ${Math.ceil((60000 - (now - lastBoom)) / 1000)}s before using again.`);
  lastBoom = now;

  const meta = await sock.groupMetadata(jid);
  const mentions = meta.participants.map(p => p.id);

  for (let i = 0; i < count; i++) {
    await sock.sendMessage(jid, { text: text, mentions: mentions });
    if (i < count - 1) await new Promise(r => setTimeout(r, 60000));
  }
}

async function doHidetag(sock, msg, args) {
  const jid = msg.key.remoteJid;
  if (!jid.endsWith("@g.us")) return reply(sock, msg, "❌ Use in group");

  // REMOVED group admin check. REPLACED with Bot Owner only.
  if (!isBotOwner(sock, msg)) return reply(sock, msg, "❌ Only Bot Owner can use .hidetag");

  // .hidetag hello everyone - 1x message, tags all hidden
  const text = args.join(" ");
  if (!text) return reply(sock, msg, "Usage: .hidetag hello everyone");

  const meta = await sock.groupMetadata(jid);
  const mentions = meta.participants.map(p => p.id);

  await sock.sendMessage(jid, { text: text, mentions: mentions });
}

module.exports = {
  category: "BOOM / SPAM / HIDETAG",
  commands: {
    boom: async (sock, msg, args) => { await doBoomSpam(sock, msg, args); },
    spam: async (sock, msg, args) => { await doBoomSpam(sock, msg, args); },
    hidetag: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
    // alias - same as hidetag
    htag: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
    tagall: async (sock, msg, args) => { await doHidetag(sock, msg, args); },
  }
};
