function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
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
async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") {
        for (const id of getAllParticipantIds(p)) admins.add(id);
      }
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

module.exports = {
  name: "linktag",
  aliases: ["ltag", "grouplinktag"],
  desc: "Linktag - 1 Post Only - Link + 50 Invisible Hidetag Under It + 🎉",
  category: "Group",
  ownerOnly: true,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply } = a); }
    else { sock = a; m = b; const ctx = c || {}; args = ctx.args || []; from = ctx.from || m?.chat || m?.from; sender = ctx.sender || m?.sender; isOwner = ctx.isOwner || m?.isOwner; config = ctx.config; reply = ctx.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };

    const chat = from;
    if (!chat || !chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    // ===== ADMIN CHECK - SAME AS GHOSTTAG =====
    const { admins, metadata } = await getAdmins(sock, chat);
    const senderIds = getAllSenderIds(m, sender);
    let isSenderAdmin = false;
    if (m?.isAdmin === true) isSenderAdmin = true;
    else { for (const id of senderIds) if (admins.has(id)) isSenderAdmin = true; }
    if (!isSenderAdmin && !isAnyOwner(sock, m, sender, config)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }
    if (!metadata) return reply("❌ Could not load group info. Try again.");

    // ===== GET LINK + MESSAGE =====
    let input = (args || []).join(" ").trim();
    if (!input) {
      input = m?.message?.conversation || m?.message?.extendedTextMessage?.text || "";
      input = String(input).replace(/^[.!\/]?(linktag|ltag|grouplinktag)\s*/i, "").trim();
    }
    if (!input) return reply("Usage:\n.linktag https://chat.whatsapp.com/xxxxx Join my group");

    const linkMatch = input.match(/https?:\/\/chat\.whatsapp\.com\/[A-Za-z0-9?=&_\-\.]+/i);
    if (!linkMatch) return reply("❌ No valid WhatsApp group link found.\nSend like:\n.linktag https://chat.whatsapp.com/xxxxx");
    const groupLink = linkMatch[0];
    let customMsg = input.replace(groupLink, "").trim();
    if (!customMsg) customMsg = "Join my group";

    // ===== MEMBERS - REAL JID, LID SAFE, BOT EXCLUDED =====
    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)]);
    if (sock.user?.id) botIds.add(String(sock.user.id).split(":")[0].split("@")[0]);
    const allMembers = [];
    for (const p of metadata.participants) {
      const pIds = getAllParticipantIds(p);
      let isBot = false; for (const b of botIds) if (b && pIds.has(b)) isBot = true;
      if (isBot) continue;
      if (p.id) allMembers.push(p.id);
    }
    if (!allMembers.length) return reply("❌ No members to tag.");

    // ===== FIX: ONLY FIRST 50 - IN SAME POST, NO CHUNKS, NO SECOND MESSAGE =====
    const first50 = allMembers.slice(0, 50);

    // ===== HIDETAG INVISIBLE - UNDER THE LINK =====
    // ZW = ghosttag invisible char - no @, no names go show
    const ZW = "\u200b\u2060\u200b";
    // Read More break - push hidetag under "Read More" so e dey hidden under link
    const readMore = "\n\u200B".repeat(400);
    // 50 invisible chars - one for each hidetag, all hidden under Read More
    const hideBlock = ZW.repeat(50);

    // ===== ONE POST ONLY =====
    // Top: Custom + Link (with PFP preview)
    // Under: Read More + 50 invisible hidetag (everyone for that 50 go get ping)
    const finalText = `${customMsg}\n\n${groupLink}${readMore}\n${hideBlock}`;

    // Delay for PFP preview
    await new Promise(r => setTimeout(r, 2500));

    // ===== SEND ONLY ONCE - NO RESEND LINK, NO SEPARATE GHOSTTAG =====
    await sock.sendMessage(chat, { text: finalText, mentions: first50 }, { quoted: m });

    // ===== 🎉 REACTION =====
    try { await sock.sendMessage(chat, { react: { text: "🎉", key: m.key } }); } catch {}
  }
};
