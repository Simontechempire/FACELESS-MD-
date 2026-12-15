const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(l) { return Array.isArray(l) ? l.map(digits) : []; }
function getSenderIds(m, sender) {
  const s = new Set();
  const add = (v) => { const d = digits(v); if (d) s.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return s;
}
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  return ids;
}
function isPairedOwner(sock, ids) {
  if (!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}
function isMainOwner(ids, config) {
  let fileOwners = [];
  try { fileOwners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
  // ✅ FIX: check all owner fields your config might use
  const list = [...(config?.mainOwner || []), ...(config?.owners || []), ...(config?.ownerNumbers || []), ...fileOwners, process.env.MAIN_OWNER || "", process.env.OWNER_NUMBER || "", process.env.OWNER || ""].map(digits).filter(Boolean);
  for (const id of ids) if (list.includes(id)) return true;
  return false;
}
function isAnyOwner(sock, m, sender, config) {
  if (m?.key?.fromMe || m?.fromMe) return true;
  if (m?.isOwner) return true;
  const ids = getSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}
const startTime = Date.now();
function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  return `${d}d ${h}h ${m}m ${sec}s`;
}
function banFile() { return path.join("./database", "banned.json"); }
function loadBan() { try { return JSON.parse(fs.readFileSync(banFile(), "utf8")); } catch { return []; } }
function saveBan(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(banFile(), JSON.stringify(d, null, 2)); }
// ✅ FIX: contextInfo from ANY message type, not just extendedText
function getCtx(m) {
  const msg = m?.message || {};
  return msg.extendedTextMessage?.contextInfo
    || msg.imageMessage?.contextInfo
    || msg.videoMessage?.contextInfo
    || msg.documentMessage?.contextInfo
    || msg.stickerMessage?.contextInfo
    || msg.viewOnceMessage?.message?.imageMessage?.contextInfo
    || msg.viewOnceMessageV2?.message?.imageMessage?.contextInfo
    || {};
}

module.exports = {
  name: "owner",
  aliases: ["ownercmd", "ocmd"],
  desc: "All owner commands in one file - 40 cmds",
  category: "Owner",
  // ✅ FIX: MUST be false. If true, sessionManager blocks you silently on LID before execute() runs.
  // Internal isAnyOwner() below is the real owner check.
  ownerOnly: false,
  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if (a && a.sock) { ({ sock, m, args = [], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx2 = c || {}; args = ctx2.args || []; from = ctx2.from || m?.chat || m?.from; sender = ctx2.sender || m?.sender; isOwner = ctx2.isOwner || m?.isOwner; config = ctx2.config; reply = ctx2.reply || m?.reply; }
    if (!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!config) config = { mainOwner: [] };
    if (!isAnyOwner(sock, m, sender, config)) return reply("🔐 Owner only.");
    const sub = (args[0] || "help").toLowerCase();
    const rest = args.slice(1);
    const restText = rest.join(" ");
    const ctx = getCtx(m);
    const getTarget = () => {
      if (ctx.mentionedJid?.length) return ctx.mentionedJid[0];
      if (ctx.participant) return ctx.participant;
      if (ctx.participantAlt) return ctx.participantAlt;
      if (rest[0]) {
        const d = digits(rest[0]);
        return d + "@s.whatsapp.net";
      }
      return null;
    };
    const getTargetDigits = () => digits(getTarget());
    try {
      if (sub === "help" || sub === "menu") {
        return reply(`👑 *OWNER CMDS - 40*\n\n.owner restart\n.owner shutdown\n.owner ping\n.owner uptime\n.owner mode public/private\n.owner broadcast <text>\n.owner bgroup <text>\n.owner bstatus <text>\n.owner setpp (reply image)\n.owner block @user\n.owner unblock @user\n.owner ban @user\n.owner unban @user\n.owner banlist\n.owner unbanall\n.owner join <link>\n.owner leave\n.owner allgroups\n.owner del (reply msg)\n.owner setprefix <prefix>\n.owner setbio <bio>\n.owner setname <name>\n.owner autoread on/off\n.owner autostatus on/off\n.owner eval <code>\n.owner exec <cmd>\n.owner getsession\n.owner pair <number>\n.owner clearsession\n.owner gcstatus <text>\n.owner status\n.owner stats\n.owner sendto <num> <msg>\n.owner getpp @user\n.owner check <number>\n.owner backup\n.owner setowner <num>\n.owner listowner\n.owner invite\n.owner clearcache`);
      }
      if (sub === "runtime") return reply(`💀 runtime! ${Date.now() - (m?.messageTimestamp ? m.messageTimestamp * 1000 : Date.now())}ms`);
      if (sub === "uptime") return reply(`⏰ Uptime: ${formatUptime(Date.now() - startTime)}`);
      if (sub === "restart") { await reply("♻️ Restarting..."); process.exit(0); return; }
      if (sub === "shutdown") { await reply("🛑 Shutting down..."); try { await sock.end(); } catch {} process.exit(0); return; }
      if (sub === "mode") {
        if (!["public", "private", "self"].includes(rest[0]?.toLowerCase())) return reply("Usage: .owner mode public/private");
        globalThis.botMode = rest[0].toLowerCase();
        return reply(`✅ Mode set to: ${globalThis.botMode}`);
      }
      if (sub === "broadcast" || sub === "bc") {
        if (!restText) return reply("Usage: .owner broadcast <text>");
        const chats = await sock.groupFetchAllParticipating().catch(() => ({}));
        let sent = 0;
        for (const g of Object.keys(chats)) { try { await sock.sendMessage(g, { text: `📣 *BROADCAST*\n\n${restText}` }); sent++; await new Promise(r => setTimeout(r, 800)); } catch {} }
        return reply(`✅ Broadcast sent to ${sent} groups.`);
      }
      if (sub === "bgroup") {
        if (!restText) return reply("Usage: .owner bgroup <text>");
        const chats = await sock.groupFetchAllParticipating();
        let sent = 0;
        for (const g of Object.keys(chats)) { try { await sock.sendMessage(g, { text: restText }); sent++; await new Promise(r => setTimeout(r, 800)); } catch {} }
        return reply(`✅ Sent to ${sent} groups.`);
      }
      if (sub === "bstatus") {
        if (!restText) return reply("Usage: .owner bstatus <text>");
        await sock.sendMessage("status@broadcast", { text: restText }, { statusJidList: [] });
        return reply("✅ Posted to your status.");
      }
      if (sub === "setpp") {
        const qMsg = ctx.quotedMessage;
        let target = null;
        if (m.message?.imageMessage) target = m;
        else if (qMsg?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, participantAlt: ctx.participantAlt, fromMe: false }, message: qMsg };
        if (!target) return reply("Reply to an image with .owner setpp");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger || { level: "silent" }, reuploadRequest: sock.updateMediaMessage });
        await sock.updateProfilePicture(sock.user.id, Buffer.from(buf));
        return reply("✅ Bot profile picture updated.");
      }
      if (sub === "block") {
        const t = getTarget(); if (!t) return reply("Usage: .owner block @user");
        await sock.updateBlockStatus(t, "block");
        return reply(`✅ Blocked @${digits(t)}`);
      }
      if (sub === "unblock") {
        const t = getTarget(); if (!t) return reply("Usage: .owner unblock @user");
        await sock.updateBlockStatus(t, "unblock");
        return reply(`✅ Unblocked @${digits(t)}`);
      }
      if (sub === "ban") {
        const d = getTargetDigits(); if (!d) return reply("Usage: .owner ban @user");
        const bans = loadBan();
        if (!bans.includes(d)) bans.push(d); saveBan(bans);
        return reply(`✅ Banned @${d} from bot.`);
      }
      if (sub === "unban") {
        const d = getTargetDigits(); if (!d) return reply("Usage: .owner unban @user");
        const bans = loadBan().filter(x => x !== d); saveBan(bans);
        return reply(`✅ Unbanned @${d}.`);
      }
      if (sub === "banlist") {
        const bans = loadBan();
        if (!bans.length) return reply("No banned users.");
        return reply(`🚫 *BANNED*\n\n${bans.map((b, i) => `${i + 1}. @${b}`).join("\n")}`);
      }
      if (sub === "unbanall") { saveBan([]); return reply("✅ All bans cleared."); }
      if (sub === "join") {
        if (!rest[0]) return reply("Usage: .owner join <group link>");
        const code = rest[0].split("/").pop().split("?")[0];
        const jid = await sock.groupAcceptInvite(code);
        return reply(`✅ Joined group: ${jid}`);
      }
      if (sub === "leave") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        await reply("👋 Leaving...");
        await sock.groupLeave(from);
        return;
      }
      if (sub === "allgroups" || sub === "grouplist") {
        const chats = await sock.groupFetchAllParticipating();
        const list = Object.values(chats);
        return reply(`👥 *GROUPS (${list.length})*\n\n${list.map((g, i) => `${i + 1}. ${g.subject} - ${g.participants.length} members\nID: ${g.id}`).join("\n\n")}`);
      }
      if (sub === "del" || sub === "delete") {
        if (!ctx.stanzaId) return reply("Reply to a message with .owner del");
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: true, id: ctx.stanzaId, participant: sock.user.id } });
        return;
      }
      if (sub === "setprefix") {
        if (!rest[0]) return reply("Usage: .owner setprefix !");
        globalThis.botPrefix = rest[0];
        try { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync("./database/prefix.json", JSON.stringify({ prefix: rest[0] })); } catch {}
        return reply(`✅ Prefix set to: ${rest[0]}`);
      }
      if (sub === "setbio") {
        if (!restText) return reply("Usage: .owner setbio <bio>");
        await sock.updateProfileStatus(restText);
        return reply(`✅ Bio updated to: ${restText}`);
      }
      if (sub === "setname") {
        if (!restText) return reply("Usage: .owner setname <name>");
        await sock.updateProfileName(restText);
        return reply(`✅ Bot name set to: ${restText}`);
      }
      if (sub === "autoread") {
        if (!["on", "off"].includes(rest[0])) return reply("Usage: .owner autoread on/off");
        globalThis.autoRead = rest[0] === "on";
        return reply(`✅ AutoRead ${rest[0].toUpperCase()}`);
      }
      if (sub === "autostatus") {
        if (!["on", "off"].includes(rest[0])) return reply("Usage: .owner autostatus on/off");
        globalThis.autoStatus = rest[0] === "on";
        return reply(`✅ AutoStatus ${rest[0].toUpperCase()}`);
      }
      if (sub === "eval") {
        const code = args.slice(1).join(" ");
        if (!code) return reply("Usage: .owner eval <code>");
        try {
          let result = await eval(code);
          if (typeof result === "object") result = JSON.stringify(result, null, 2);
          return reply(`✅ *EVAL RESULT*\n\n${String(result).slice(0, 3000)}`);
        } catch (e) { return reply(`❌ Eval error:\n${e.message}`); }
      }
      if (sub === "exec") {
        const cmd = args.slice(1).join(" ");
        if (!cmd) return reply("Usage: .owner exec <cmd>");
        exec(cmd, { timeout: 15000 }, (err, stdout, stderr) => {
          reply(`$ ${cmd}\n\n${stdout || stderr || err?.message || "Done"}`.slice(0, 3000));
        });
        return;
      }
      if (sub === "getsession") {
        return reply(`🔑 *SESSION*\n\nBot: @${digits(sock.user?.id)}\nUptime: ${formatUptime(Date.now() - startTime)}\nSession is in your auth folder on server.`);
      }
      if (sub === "pair") {
        const num = digits(rest[0]);
        if (!num) return reply("Usage: .owner pair 2348012345678");
        try {
          const code = await sock.requestPairingCode(num);
          return reply(`🔑 Pairing code for ${num}:\n\n*${code}*\n\nEnter in WhatsApp > Linked Devices > Link with phone number.`);
        } catch (e) { return reply(`❌ Pair failed: ${e.message}`); }
      }
      if (sub === "clearsession") {
        await reply("🧹 Clearing session, logging out...");
        try { await sock.logout(); } catch {}
        return;
      }
      if (sub === "gcstatus") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        if (!restText) return reply("Usage: .owner gcstatus <text>");
        const { generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");
        const inner = await generateWAMessageContent({ conversation: restText }, { upload: sock.waUploadToServer, logger: sock.logger });
        const outer = generateWAMessageFromContent(from, { groupStatusMessageV2: { message: inner.message } }, { userJid: sock.user?.id });
        await sock.relayMessage(from, outer.message, { messageId: outer.key.id, additionalNodes: [{ tag: "meta", attrs: { is_group_status: "true", origin: "group_status" } }] });
        return reply("✅ Posted to this group status.");
      }
      if (sub === "status") {
        return reply(`🤖 *BOT STATUS*\n\nBot: @${digits(sock.user?.id)}\nUptime: ${formatUptime(Date.now() - startTime)}\nMode: ${globalThis.botMode || "public"}\nPrefix: ${globalThis.botPrefix || "."}\nBanned: ${loadBan().length}`);
      }
      if (sub === "stats") {
        const chats = await sock.groupFetchAllParticipating().catch(() => ({}));
        const groups = Object.values(chats);
        const totalMembers = groups.reduce((a, g) => a + (g.participants?.length || 0), 0);
        return reply(`📊 *BOT STATS*\n\n👥 Groups: ${groups.length}\n👤 Total Members: ${totalMembers}\n🚫 Banned: ${loadBan().length}\n⏰ Uptime: ${formatUptime(Date.now() - startTime)}\n🤖 Bot: @${digits(sock.user?.id)}\nMode: ${globalThis.botMode || "public"}`);
      }
      if (sub === "sendto") {
        const num = digits(rest[0]);
        const msg = rest.slice(1).join(" ");
        if (!num || !msg) return reply("Usage: .owner sendto 2348012345678 Hello");
        await sock.sendMessage(num + "@s.whatsapp.net", { text: msg });
        return reply(`✅ Sent DM to @${num}`);
      }
      if (sub === "getpp") {
        const t = getTarget(); if (!t) return reply("Usage: .owner getpp @user");
        try {
          const url = await sock.profilePictureUrl(t, "image");
          const axios = require("axios");
          const r = await axios.get(url, { responseType: "arraybuffer" });
          return await sock.sendMessage(from, { image: Buffer.from(r.data), caption: `🖼️ Profile pic of @${digits(t)}` }, { quoted: m });
        } catch { return reply("❌ User has no profile picture or it is private."); }
      }
      if (sub === "check" || sub === "checknumber") {
        const num = digits(rest[0]);
        if (!num) return reply("Usage: .owner check 2348012345678");
        const res = await sock.onWhatsApp(num + "@s.whatsapp.net");
        if (res?.length && res[0]?.exists) return reply(`✅ @${num} IS on WhatsApp.\nJID: ${res[0].jid}`);
        return reply(`❌ @${num} is NOT on WhatsApp.`);
      }
      if (sub === "backup") {
        try {
          const files = fs.readdirSync("./database");
          return reply(`💾 *BACKUP - DATABASE*\n\n${files.map(f => `• ${f}`).join("\n")}\n\nTotal: ${files.length} files\nBackup is in ./database folder on your server.`);
        } catch { return reply("❌ No ./database folder found."); }
      }
      if (sub === "setowner") {
        const num = digits(rest[0] || getTarget());
        if (!num) return reply("Usage: .owner setowner 2348012345678");
        try {
          fs.mkdirSync("./database", { recursive: true });
          let owners = [];
          try { owners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
          if (!owners.includes(num)) owners.push(num);
          fs.writeFileSync("./database/owners.json", JSON.stringify(owners, null, 2));
          return reply(`✅ Added @${num} as Main Owner.`);
        } catch (e) { return reply(`❌ ${e.message}`); }
      }
      if (sub === "listowner" || sub === "owners") {
        let owners = [];
        try { owners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
        const fromConfig = normList(config?.mainOwner);
        const all = [...new Set([...owners, ...fromConfig])];
        if (!all.length) return reply("No extra owners saved.");
        return reply(`👑 *OWNERS*\n\n${all.map((o, i) => `${i + 1}. @${o}`).join("\n")}`);
      }
      if (sub === "invite" || sub === "fetchinvite" || sub === "link") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        try {
          const code = await sock.groupInviteCode(from);
          return reply(`🔗 *GROUP INVITE LINK*\n\nhttps://chat.whatsapp.com/${code}`);
        } catch { return reply("❌ Could not get invite link. Make bot admin."); }
      }
      if (sub === "clearcache") {
        try {
          const files = fs.readdirSync("./database").filter(f => f.includes("temp") || f.includes("cache"));
          files.forEach(f => { try { fs.unlinkSync(path.join("./database", f)); } catch {} });
          return reply(`🧹 Cache cleared. Deleted ${files.length} temp files.`);
        } catch { return reply("✅ Cache already clean."); }
      }
      return reply("❌ Unknown owner cmd. Use .owner help");
    } catch (e) {
      console.log("[OWNER ERROR]", e);
      return reply(`❌ Owner error:\n${e.message}`);
    }
  }
};
