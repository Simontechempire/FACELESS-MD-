const fs = require("fs");
const path = require("path");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

// YOUR VIDEO - go play for top of goodbye message
const GOODBYE_VIDEO = "https://files.catbox.moe/689iu4.mp4";

function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}

async function sendGoodbye(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    // ONLY send if BOT na admin for this group - if bot no be admin, no send
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    if (sock.user?.id) botIds.add(String(sock.user.id).split(":")[0].split("@")[0]);
    let botAdmin = false;
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") {
        const pIds = getAllParticipantIds(p);
        for (const b of botIds) if (b && pIds.has(b)) botAdmin = true;
      }
    }
    if (!botAdmin) return; // Bot no be admin for this group - skip, no send

    const user = digits(jid);
    const userP = metadata.participants.find(p => getAllParticipantIds(p).has(user));
    const userJid = userP?.id || jid;
    const groupName = metadata.subject || "Group";
    const members = metadata.participants.length;

    // ✨ BEAUTIFUL STYLISH ANIMATED GOODBYE ✨
    const caption =
`╭───〔 🌙 *G O O D B Y E* 〕───╮\n` +
`│\n` +
`│  👋  *@${user} left...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  🏠  *${groupName}*\n` +
`│  👥  *Members now:* ${members}\n` +
`│  💔  *We go miss you...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  🕊️  *Goodbye, take care...*\n` +
`│  ✨  *Door still open for you.*\n` +
`│\n` +
`╰───〔 👋 *SEE YOU AGAIN* 〕───╯`;

    // VIDEO for top + caption - send as video with gifPlayback for animation feel
    try {
      await sock.sendMessage(chat, {
        video: { url: GOODBYE_VIDEO },
        caption: caption,
        mentions: [userJid],
        gifPlayback: true,
        mimetype: "video/mp4"
      });
    } catch (e) {
      // If video fail (network), send text only - no go fail silently
      console.log("[GOODBYE VIDEO FAIL]", e.message);
      await sock.sendMessage(chat, { text: caption, mentions: [userJid] });
    }
  } catch (e) { console.log("[GOODBYE ERROR]", e.message); }
}

module.exports = {
  name: "goodbye",
  aliases: ["bye", "left"],
  desc: "Auto goodbye with video - always ON for groups where bot is admin",
  category: "Group",
  ownerOnly: false,

  // AUTO - called by your main file on group-participants.update
  // NO ON/OFF - always active
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "remove") return;
    const chat = update.id;
    if (!chat || !chat.endsWith("@g.us")) return;
    for (const jid of update.participants) {
      // Don't say goodbye to bot itself
      if (digits(jid) === digits(sock.user?.id) || digits(jid) === digits(sock.user?.lid)) continue;
      // Send immediately, no delay, no check for ON/OFF
      await sendGoodbye(sock, chat, jid);
    }
  },

  // ALSO support direct call from connection.js: onMessage style
  onMessage: async (sock, update) => {
    if (update?.action) await module.exports.onGroupUpdate(sock, update);
  },

  // .goodbye @user = manual test only, NO on/off
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.\nGoodbye na auto - e go send by itself when person comot.");

    // Manual test - .goodbye @user or reply
    let target = null;
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    if (ctx.mentionedJid?.length) target = ctx.mentionedJid[0];
    if (!target && ctx.participant) target = ctx.participant;
    if (!target && ctx.participantAlt) target = ctx.participantAlt;
    if (!target && args[0]) {
      try {
        const metadata = await sock.groupMetadata(chat);
        const found = metadata.participants.find(x => getAllParticipantIds(x).has(digits(args[0])));
        if (found) target = found.id;
      } catch {}
    }
    if (!target) {
      return reply(
        `👋 *GOODBYE - AUTO*\n\n` +
        `✅ Always ON - No need .goodbye on/off\n` +
        `✅ Go send to EVERY group where bot na admin\n` +
        `✅ Go send immediately person comot\n` +
        `🎬 Video: Included for top\n\n` +
        `Test am: .goodbye @user`
      );
    }
    await sendGoodbye(sock, chat, target);
    return reply("✅ Test goodbye sent.");
  }
};
