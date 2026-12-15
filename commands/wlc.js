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
      console.log("[WLC VIDEO FAIL]", e.message);
      await sock.sendMessage(chat, { text: caption, mentions: [userJid] });
    }
  } catch (e) { console.log("[WLC ERROR]", e.message); }
}

async function onGroupUpdate(sock, update) {
  if (update.action !== "add") return;
  const chat = update.id;
  if (!chat || !chat.endsWith("@g.us")) return;
  for (const jid of update.participants) {
    if (digits(jid) === digits(sock.user?.id) || digits(jid) === digits(sock.user?.lid)) continue;
    await new Promise(r => setTimeout(r, 1000));
    await sendWelcome(sock, chat, jid);
  }
}

// ✅ SELF-ATTACH - no sessionManager edit needed
function attach(sock) {
  if (!sock || sock._wlcAttached) return;
  sock._wlcAttached = true;
  sock.ev.on("group-participants.update", async (update) => {
    try { await onGroupUpdate(sock, update); } catch (e) { console.log("[WLC EV]", e.message); }
  });
  console.log("[WLC] Listener attached ✅");
}

module.exports = {
  name: "wlc",
  aliases: ["welcome", "wel"],
  desc: "Auto welcome - always ON, everywhere",
  category: "Group",
  ownerOnly: false,

  attachEngine: attach,

  // ✅ THIS IS HOW IT LOADS WITH NO sessionManager EDIT
  // sessionManager already calls onMessage for EVERY message.
  // First message = attach listener, then joins work after that.
  onMessage: async ({ sock, m, from }) => {
    try {
      attach(sock);

      // Also catch join via stub message if it comes as a message
      if (m && from && String(from).endsWith("@g.us")) {
        const stub = m.messageStubType;
        // 27 = GROUP_PARTICIPANT_ADD, 28 = GROUP_PARTICIPANT_REMOVE (Baileys stub)
        if (stub === 27 || stub === "GROUP_PARTICIPANT_ADD") {
          const params = m.messageStubParameters || [];
          for (const jid of params) {
            if (digits(jid) === digits(sock.user?.id)) continue;
            await sendWelcome(sock, from, jid);
          }
        }
      }
    } catch {}
  },

  onGroupUpdate,

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.\nWelcome na auto - e go send by itself when person join.");
    return reply(
      `🎉 *WELCOME - AUTO*\n\n` +
      `✅ Always ON\n` +
      `✅ No .wlc on / off\n` +
      `✅ No .wlc @user\n` +
      `✅ Go send to EVERY group - admin or non-admin\n` +
      `✅ Go send immediately person join`
    );
  }
};
