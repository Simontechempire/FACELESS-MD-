const axios = require("axios");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }

const WELCOME_VIDEO = "https://files.catbox.moe/689iu4.mp4";

function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}

async function sendWelcome(sock, chat, jid) {
  try {
    const metadata = await sock.groupMetadata(chat);
    // ✅ NO botAdmin check - send everywhere, admin + non-admin
    const user = digits(jid);
    const userP = metadata.participants.find(p => getAllParticipantIds(p).has(user));
    const userJid = userP?.id || jid;
    const groupName = metadata.subject || "Group";
    const members = metadata.participants.length;

    const caption =
`╭───〔 🎉 *W E L C O M E* 〕───╮\n` +
`│\n` +
`│  👋  *@${user} joined...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  🏠  *${groupName}*\n` +
`│  👥  *Members now:* ${members}\n` +
`│  🎉  *Welcome to the family...*\n` +
`│\n` +
`│  ✦ ──── ✦ ──── ✦\n` +
`│\n` +
`│  📖  *Read group rules & enjoy!*\n` +
`│  ✨  *Make yourself at home.*\n` +
`│\n` +
`╰───〔 🎉 *WELCOME TO THE GROUP* 〕───╯`;

    try {
      const r = await axios.get(WELCOME_VIDEO, { responseType: "arraybuffer", timeout: 20000, headers: { "User-Agent": "Mozilla/5.0" } });
      await sock.sendMessage(chat, {
        video: Buffer.from(r.data),
        caption: caption,
        mentions: [userJid],
        gifPlayback: true,
        mimetype: "video/mp4"
      });
    } catch (e) {
      console.log("[WELCOME VIDEO FAIL]", e.message);
      await sock.sendMessage(chat, { text: caption, mentions: [userJid] });
    }
  } catch (e) { console.log("[WELCOME ERROR]", e.message); }
}

module.exports = {
  name: "welcome",
  aliases: ["wel"],
  desc: "Auto welcome - always ON, everywhere",
  category: "Group",
  ownerOnly: false,

  // ✅ ONLY METHOD - auto on join, nothing else
  onGroupUpdate: async (sock, update) => {
    if (update.action !== "add") return;
    const chat = update.id;
    if (!chat || !chat.endsWith("@g.us")) return;
    for (const jid of update.participants) {
      if (digits(jid) === digits(sock.user?.id) || digits(jid) === digits(sock.user?.lid)) continue;
      await sendWelcome(sock, chat, jid);
    }
  },

  onMessage: async (sock, update) => {
    if (update?.action) await module.exports.onGroupUpdate(sock, update);
  },

  // ✅ .welcome typed alone = info only. NO @user, NO manual send, NO on/off
  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.\nWelcome na auto - e go send by itself when person join.");
    // ❌ REMOVED: .welcome @user, mentionedJid, participant, args[0] lookup, sendWelcome manual test
    return reply(
      `🎉 *WELCOME - AUTO*\n\n` +
      `✅ Always ON\n` +
      `✅ No .welcome on / off\n` +
      `✅ No .welcome @user\n` +
      `✅ Go send to EVERY group - admin or non-admin\n` +
      `✅ Go send immediately person join`
    );
  }
};
