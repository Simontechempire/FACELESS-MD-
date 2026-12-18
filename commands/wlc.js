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
      console.log(`[WLC SENT] @${user} in ${groupName}`);
    } catch (e) {
      console.log("[WLC VIDEO FAIL]", e.message);
      await sock.sendMessage(chat, { text: caption, mentions: [userJid] });
    }
  } catch (e) { console.log("[WLC ERROR]", e.message); }
}

async function onGroupUpdate(sock, update) {
  // FIX: Baileys 7 sends action as "add" OR "ADD" OR in update.participants
  console.log("[WLC EVENT]", update.action, update.id, update.participants);
  if (!update || !update.participants) return;
  const action = String(update.action || "").toLowerCase();
  if (action !== "add" && action !== "join") return;
  const chat = update.id;
  if (!chat || !chat.endsWith("@g.us")) return;
  for (const jid of update.participants) {
    if (digits(jid) === digits(sock.user?.id) || digits(jid) === digits(sock.user?.lid)) continue;
    await new Promise(r => setTimeout(r, 800));
    await sendWelcome(sock, chat, jid);
  }
}

// ✅ FIX: Attach immediately + prevent double attach per sock
function attach(sock) {
  if (!sock || !sock.ev) return;
  if (sock._wlcAttached) return;
  sock._wlcAttached = true;
  sock.ev.on("group-participants.update", async (update) => {
    try { await onGroupUpdate(sock, update); } catch (e) { console.log("[WLC EV]", e.message); }
  });
  console.log("[WLC] Listener attached ✅ - Will send on join");
  // Also try global sock for old code
  global.sock = global.sock || sock;
}

module.exports = {
  name: "wlc",
  aliases: ["welcome", "wel"],
  desc: "Auto welcome - always ON, everywhere",
  category: "Group",
  ownerOnly: false,

  attachEngine: attach,
  attach: attach,
  onGroupUpdate,

  // Keep onMessage as BACKUP only - not main attach
  onMessage: async ({ sock, m, from }) => {
    try {
      attach(sock);
      if (m && from && String(from).endsWith("@g.us")) {
        const stub = m.messageStubType;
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

  execute: async (a, b, c) => {
    let sock, m, args, from, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only.\nWelcome na auto - e go send by itself when person join.");
    // TEST: Send welcome for YOU to test if it works
    if (args[0]?.toLowerCase() === "test") {
      await sendWelcome(sock, chat, m.sender);
      return reply("✅ Test welcome sent! If you saw video, it works.");
    }
    return reply(
      `🎉 *WELCOME - AUTO*\n\n` +
      `✅ Always ON\n` +
      `✅ No .wlc on / off\n` +
      `✅ Go send to EVERY group\n` +
      `✅ Test: .wlc test`
    );
  }
};
