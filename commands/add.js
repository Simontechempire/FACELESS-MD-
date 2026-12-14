const fs = require("fs");
const path = require("path");

function digits(v) {
  return String(v || "").split(":")[0].replace(/\D/g, "");
}
function normList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => digits(x));
}

function exemptFile(botId, groupId) {
  return path.join("./database", `inactivetag_exempt_${botId}_${groupId.replace(/[^0-9]/g, "")}.json`);
}

function loadExempt(botId, groupId) {
  try {
    const file = exemptFile(botId, groupId);
    if (!fs.existsSync(file)) return [];
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch { return []; }
}

function saveExempt(botId, groupId, list) {
  try {
    const dir = path.join("./database");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(exemptFile(botId, groupId), JSON.stringify([...new Set(list.map(digits))], null, 2));
  } catch {}
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === "admin" || p.admin === "superadmin") admins.add(digits(p.id));
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

module.exports = {
  name: "add",
  aliases: ["addexempt", "addex"],
  desc: "Add user to inactive exempt list",
  category: "Group",
  ownerOnly: false,

  execute: async ({ from, sender, args, number, isOwner, config, reply, sock, m }) => {
    const chat = from;
    if (!chat.endsWith("@g.us")) return reply("❌ This command works inside groups only.");

    const { admins, metadata } = await getAdmins(sock, chat);
    const me = digits(sender);

    // FIX: Owner check - digits vs digits
    const owners = normList(config?.mainOwner);
    const isSenderAdmin = admins.has(me);
    if (!isSenderAdmin && !isOwner && !owners.includes(me)) {
      return reply("⛔ Only group admins and bot owners can use this.");
    }

    if (!metadata) return reply("❌ Could not load group info. Try again.");

    const botId = digits(number);

    // GET TARGETS - mention / reply / number
    let ids = [];
    const ctx = m?.message?.extendedTextMessage?.contextInfo || {};
    const mentioned = ctx.mentionedJid || [];
    for (const jid of mentioned) ids.push(digits(jid));
    if (ctx.participant) ids.push(digits(ctx.participant));
    for (const a of args) {
      const d = digits(a);
      if (d.length >= 7) ids.push(d);
    }
    const targets = [...new Set(ids.filter(Boolean))];

    if (!targets.length) return reply("❌ Usage: `.add @user`\nReply to user or tag them.");

    // FIX: Only add people actually in group
    let exempt = loadExempt(botId, chat);
    let added = 0;
    let skipped = [];

    for (const t of targets) {
      const inGroup = metadata.participants.find(p => digits(p.id) === t);
      if (!inGroup) { skipped.push(`${t} - not in group`); continue; }
      if (exempt.includes(t)) { skipped.push(`${t} - already exempt`); continue; }
      exempt.push(t); added++;
    }
    saveExempt(botId, chat, exempt);

    let msg = `✅ Added ➕ ${added} user(s) to exempt list.\nThey will NOT be tagged as inactive.\n\nTotal exempt: ${exempt.length}`;
    if (skipped.length) msg += `\n⚠️ Skipped:\n${skipped.join("\n")}`;
    return reply(msg);
  }
};
