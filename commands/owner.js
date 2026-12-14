const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");
const { downloadMediaMessage } = require("@whiskeysockets/baileys");

function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function normList(l) { return Array.isArray(l) ? l.map(digits) : []; }
const startTime = Date.now();
function formatUptime(ms) {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
  return `${d}d ${h}h ${m}m ${sec}s`;
}
function banFile() { return path.join("./database", "banned.json"); }
function loadBan() { try { return JSON.parse(fs.readFileSync(banFile(), "utf8")); } catch { return []; } }
function saveBan(d) { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync(banFile(), JSON.stringify(d, null, 2)); }

module.exports = {
  name: "owner",
  aliases: ["ownercmd", "ocmd"],
  desc: "All owner commands in one file",
  category: "Owner",
  ownerOnly: true,

  execute: async ({ sock, m, args, from, sender, isOwner, config, reply, number }) => {
    if (!isOwner && !normList(config?.mainOwner).includes(digits(sender))) return reply("🔐 Owner only.");
    const sub = (args[0] || "help").toLowerCase();
    const rest = args.slice(1);
    const restText = rest.join(" ");
    const ctx = m.message?.extendedTextMessage?.contextInfo || {};
    const getTarget = () => {
      if (ctx.mentionedJid?.length) return ctx.mentionedJid[0];
      if (ctx.participant) return ctx.participant;
      if (rest[0]) return digits(rest[0]) + "@s.whatsapp.net";
      return null;
    };

    try {
      // HELP
      if (sub === "help" || sub === "menu") {
        return reply(`👑 *OWNER CMDS*\n\n.owner restart\n.owner shutdown\n.owner ping\n.owner uptime\n.owner mode public/private\n.owner broadcast <text>\n.owner bgroup <text>\n.owner bstatus <text>\n.owner setpp\n.owner block @user\n.owner unblock @user\n.owner ban @user\n.owner unban @user\n.owner banlist\n.owner join <link>\n.owner leave\n.owner allgroups\n.owner del\n.owner setprefix <prefix>\n.owner setbio <bio>\n.owner autoread on/off\n.owner autostatus on/off\n.owner eval <code>\n.owner exec <cmd>\n.owner getsession\n.owner pair <number>\n.owner clearsession`);
      }

      // 1. RESTART
      if (sub === "restart") { await reply("♻️ Restarting..."); process.exit(0); return; }
      // 2. SHUTDOWN
      if (sub === "shutdown") { await reply("🛑 Shutting down..."); await sock.end(); process.exit(0); return; }
      
      // 5. MODE
      if (sub === "mode") {
        if (!["public", "private", "self"].includes(rest[0]?.toLowerCase())) return reply("Usage: .owner mode public/private");
        globalThis.botMode = rest[0].toLowerCase();
        return reply(`✅ Mode set to: ${globalThis.botMode}`);
      }
      // 6. BROADCAST - all chats
      if (sub === "broadcast" || sub === "bc") {
        if (!restText) return reply("Usage: .owner broadcast <text>");
        const chats = await sock.groupFetchAllParticipating().catch(() => ({}));
        const groups = Object.keys(chats);
        let sent = 0;
        for (const g of groups) { try { await sock.sendMessage(g, { text: `📣 *BROADCAST*\n\n${restText}` }); sent++; await new Promise(r => setTimeout(r, 800)); } catch {} }
        return reply(`✅ Broadcast sent to ${sent} groups.`);
      }
      // 7. BGROUP
      if (sub === "bgroup") {
        if (!restText) return reply("Usage: .owner bgroup <text>");
        const chats = await sock.groupFetchAllParticipating();
        let sent = 0;
        for (const g of Object.keys(chats)) { try { await sock.sendMessage(g, { text: restText }); sent++; await new Promise(r => setTimeout(r, 800)); } catch {} }
        return reply(`✅ Sent to ${sent} groups.`);
      }
      // 8. BSTATUS - real status post
      if (sub === "bstatus") {
        if (!restText) return reply("Usage: .owner bstatus <text>");
        await sock.sendMessage("status@broadcast", { text: restText }, { statusJidList: [] });
        return reply("✅ Posted to your status.");
      }
      // 9. SETPP - bot pp, reply to image
      if (sub === "setpp") {
        const qMsg = ctx.quotedMessage;
        let target = null;
        if (m.message?.imageMessage) target = m;
        else if (qMsg?.imageMessage) target = { key: { remoteJid: from, id: ctx.stanzaId, participant: ctx.participant, fromMe: false }, message: qMsg };
        if (!target) return reply("Reply to an image with .owner setpp");
        const buf = await downloadMediaMessage(target, "buffer", {}, { logger: sock.logger, reuploadRequest: sock.updateMediaMessage });
        await sock.updateProfilePicture(sock.user.id, Buffer.from(buf));
        return reply("✅ Bot profile picture updated.");
      }
      // 10. BLOCK
      if (sub === "block") {
        const t = getTarget(); if (!t) return reply("Usage: .owner block @user");
        await sock.updateBlockStatus(t, "block");
        return reply(`✅ Blocked @${digits(t)}`);
      }
      // 11. UNBLOCK
      if (sub === "unblock") {
        const t = getTarget(); if (!t) return reply("Usage: .owner unblock @user");
        await sock.updateBlockStatus(t, "unblock");
        return reply(`✅ Unblocked @${digits(t)}`);
      }
      // 12. BAN
      if (sub === "ban") {
        const t = getTarget(); if (!t) return reply("Usage: .owner ban @user");
        const bans = loadBan(); const d = digits(t);
        if (!bans.includes(d)) bans.push(d); saveBan(bans);
        return reply(`✅ Banned @${d} from bot.`);
      }
      // 13. UNBAN
      if (sub === "unban") {
        const t = getTarget(); if (!t) return reply("Usage: .owner unban @user");
        const bans = loadBan().filter(x => x !== digits(t)); saveBan(bans);
        return reply(`✅ Unbanned @${digits(t)}.`);
      }
      // 14. BANLIST
      if (sub === "banlist") {
        const bans = loadBan();
        if (!bans.length) return reply("No banned users.");
        return reply(`🚫 *BANNED*\n\n${bans.map((b, i) => `${i + 1}. @${b}`).join("\n")}`);
      }
      // 15. JOIN
      if (sub === "join") {
        if (!rest[0]) return reply("Usage: .owner join <group link>");
        const code = rest[0].split("/").pop().split("?")[0];
        const jid = await sock.groupAcceptInvite(code);
        return reply(`✅ Joined group: ${jid}`);
      }
      // 16. LEAVE
      if (sub === "leave") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        await reply("👋 Leaving...");
        await sock.groupLeave(from);
        return;
      }
      // 17. ALLGROUPS
      if (sub === "allgroups" || sub === "grouplist") {
        const chats = await sock.groupFetchAllParticipating();
        const list = Object.values(chats);
        return reply(`👥 *GROUPS (${list.length})*\n\n${list.map((g, i) => `${i + 1}. ${g.subject} - ${g.participants.length} members\nID: ${g.id}`).join("\n\n")}`);
      }
      // 18. DEL - delete quoted bot message
      if (sub === "del" || sub === "delete") {
        if (!ctx.stanzaId) return reply("Reply to a message with .owner del");
        await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: true, id: ctx.stanzaId, participant: sock.user.id } });
        return;
      }
      // 19. SETPREFIX
      if (sub === "setprefix") {
        if (!rest[0]) return reply("Usage: .owner setprefix !");
        globalThis.botPrefix = rest[0];
        try { fs.mkdirSync("./database", { recursive: true }); fs.writeFileSync("./database/prefix.json", JSON.stringify({ prefix: rest[0] })); } catch {}
        return reply(`✅ Prefix set to: ${rest[0]}\nRestart may be needed depending on your handler.`);
      }
      // 20. SETBIO
      if (sub === "setbio") {
        if (!restText) return reply("Usage: .owner setbio <bio>");
        await sock.updateProfileStatus(restText);
        return reply(`✅ Bio updated to: ${restText}`);
      }
      // 21. AUTOREAD
      if (sub === "autoread") {
        if (!["on", "off"].includes(rest[0])) return reply("Usage: .owner autoread on/off");
        globalThis.autoRead = rest[0] === "on";
        return reply(`✅ AutoRead ${rest[0].toUpperCase()}`);
      }
      // 22. AUTOSTATUS
      if (sub === "autostatus") {
        if (!["on", "off"].includes(rest[0])) return reply("Usage: .owner autostatus on/off");
        globalThis.autoStatus = rest[0] === "on";
        return reply(`✅ AutoStatus ${rest[0].toUpperCase()}`);
      }
      // 23. EVAL - owner only JS
      if (sub === "eval") {
        const code = args.slice(1).join(" ");
        if (!code) return reply("Usage: .owner eval <code>");
        try {
          let result = await eval(code);
          if (typeof result === "object") result = JSON.stringify(result, null, 2);
          return reply(`✅ *EVAL RESULT*\n\n${String(result).slice(0, 3000)}`);
        } catch (e) { return reply(`❌ Eval error:\n${e.message}`); }
      }
      // 24. EXEC - terminal
      if (sub === "exec") {
        const cmd = args.slice(1).join(" ");
        if (!cmd) return reply("Usage: .owner exec <cmd>");
        exec(cmd, { timeout: 15000 }, (err, stdout, stderr) => {
          reply(`$ ${cmd}\n\n${stdout || stderr || err?.message || "Done"}`.slice(0, 3000));
        });
        return;
      }
      // 25. GETSESSION
      if (sub === "getsession") {
        return reply(`🔑 *SESSION*\n\nBot: @${digits(sock.user?.id)}\nNumber: ${digits(sock.user?.id)}\nUptime: ${formatUptime(Date.now() - startTime)}\n\nYour session is stored in your auth folder / session file on server.`);
      }
      // 26. PAIR
      if (sub === "pair") {
        const num = digits(rest[0]);
        if (!num) return reply("Usage: .owner pair 2348012345678");
        try {
          const code = await sock.requestPairingCode(num);
          return reply(`🔑 Pairing code for ${num}:\n\n*${code}*\n\nEnter in WhatsApp > Linked Devices > Link with phone number.`);
        } catch (e) { return reply(`❌ Pair failed: ${e.message}`); }
      }
      // 27. CLEARSESSION
      if (sub === "clearsession") {
        await reply("🧹 Clearing session, logging out...");
        try { await sock.logout(); } catch {}
        return;
      }
      // 28. SETNAME - bot name
      if (sub === "setname") {
        if (!restText) return reply("Usage: .owner setname <name>");
        await sock.updateProfileName(restText);
        return reply(`✅ Bot name set to: ${restText}`);
      }
      // 29. GCSTATUS - reuse: post to this group status
      if (sub === "gcstatus") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        if (!restText) return reply("Usage: .owner gcstatus <text>");
        const { generateWAMessageContent, generateWAMessageFromContent } = require("@whiskeysockets/baileys");
        const inner = await generateWAMessageContent({ conversation: restText }, { upload: sock.waUploadToServer, logger: sock.logger });
        const outer = generateWAMessageFromContent(from, { groupStatusMessageV2: { message: inner.message } }, { userJid: sock.user?.id });
        await sock.relayMessage(from, outer.message, { messageId: outer.key.id, additionalNodes: [{ tag: "meta", attrs: { is_group_status: "true", origin: "group_status" } }] });
        return reply("✅ Posted to this group status.");
      }
      // 30. STATUS - bot status info
      if (sub === "status") {
        return reply(`🤖 *BOT STATUS*\n\nBot: @${digits(sock.user?.id)}\nUptime: ${formatUptime(Date.now() - startTime)}\nMode: ${globalThis.botMode || "public"}\nPrefix: ${globalThis.botPrefix || "."}\nBanned: ${loadBan().length}`);
      }

      return reply("❌ Unknown owner cmd. Use .owner help");
    } catch (e) {
      console.log("[OWNER ERROR]", e);
      return reply(`❌ Owner error:\n${e.message}`);
    }
  }
};
      // 31. STATS - real counts
      if (sub === "stats") {
        const chats = await sock.groupFetchAllParticipating().catch(() => ({}));
        const groups = Object.values(chats);
        const totalMembers = groups.reduce((a, g) => a + (g.participants?.length || 0), 0);
        return reply(`📊 *BOT STATS*\n\n👥 Groups: ${groups.length}\n👤 Total Members: ${totalMembers}\n🚫 Banned: ${loadBan().length}\n⏰ Uptime: ${formatUptime(Date.now() - startTime)}\n🤖 Bot: @${digits(sock.user?.id)}\nMode: ${globalThis.botMode || "public"}`);
      }

      // 32. SENDTO - DM any number
      if (sub === "sendto") {
        const num = digits(rest[0]);
        const msg = rest.slice(1).join(" ");
        if (!num || !msg) return reply("Usage: .owner sendto 2348012345678 Hello");
        await sock.sendMessage(num + "@s.whatsapp.net", { text: msg });
        return reply(`✅ Sent DM to @${num}`);
      }

      // 33. GETPP - get user's profile pic
      if (sub === "getpp") {
        const t = getTarget(); if (!t) return reply("Usage: .owner getpp @user");
        try {
          const url = await sock.profilePictureUrl(t, "image");
          return await sock.sendMessage(from, { image: { url }, caption: `🖼️ Profile pic of @${digits(t)}` }, { quoted: m });
        } catch { return reply("❌ User has no profile picture or it is private."); }
      }

      // 34. CHECKNUMBER - is number on WhatsApp?
      if (sub === "check" || sub === "checknumber") {
        const num = digits(rest[0]);
        if (!num) return reply("Usage: .owner check 2348012345678");
        const res = await sock.onWhatsApp(num + "@s.whatsapp.net");
        if (res?.length && res[0]?.exists) return reply(`✅ @${num} IS on WhatsApp.\nJID: ${res[0].jid}`);
        return reply(`❌ @${num} is NOT on WhatsApp.`);
      }

      // 35. BACKUP - list database files
      if (sub === "backup") {
        try {
          const files = fs.readdirSync("./database");
          return reply(`💾 *BACKUP - DATABASE*\n\n${files.map(f => `• ${f}`).join("\n")}\n\nTotal: ${files.length} files\nBackup is in ./database folder on your server.`);
        } catch { return reply("❌ No ./database folder found."); }
      }

      // 36. UNBANALL - clear all bans
      if (sub === "unbanall") {
        saveBan([]);
        return reply("✅ All bans cleared. Everyone can use bot now.");
      }

      // 37. SETOWNER - add new main owner (saved to file)
      if (sub === "setowner") {
        const num = digits(rest[0] || getTarget());
        if (!num) return reply("Usage: .owner setowner 2348012345678");
        try {
          fs.mkdirSync("./database", { recursive: true });
          let owners = [];
          try { owners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
          if (!owners.includes(num)) owners.push(num);
          fs.writeFileSync("./database/owners.json", JSON.stringify(owners, null, 2));
          return reply(`✅ Added @${num} as Main Owner.\nThey can now use owner cmds.`);
        } catch (e) { return reply(`❌ ${e.message}`); }
      }

      // 38. LISTOWNER - list all owners
      if (sub === "listowner" || sub === "owners") {
        let owners = [];
        try { owners = JSON.parse(fs.readFileSync("./database/owners.json", "utf8")); } catch {}
        const fromConfig = normList(config?.mainOwner);
        const all = [...new Set([...owners, ...fromConfig])];
        if (!all.length) return reply("No extra owners saved.");
        return reply(`👑 *OWNERS*\n\n${all.map((o, i) => `${i + 1}. @${o}`).join("\n")}`);
      }

      // 39. FETCHINVITE - get invite link for current group
      if (sub === "invite" || sub === "fetchinvite" || sub === "link") {
        if (!from.endsWith("@g.us")) return reply("Use in group.");
        try {
          const code = await sock.groupInviteCode(from);
          return reply(`🔗 *GROUP INVITE LINK*\n\nhttps://chat.whatsapp.com/${code}`);
        } catch { return reply("❌ Could not get invite link. Make bot admin."); }
      }

      // 40. CLEAR - clear chat (delete all bot messages in this chat is not possible, so clear cache)
      if (sub === "clearcache") {
        try {
          const files = fs.readdirSync("./database").filter(f => f.includes("temp") || f.includes("cache"));
          files.forEach(f => { try { fs.unlinkSync(path.join("./database", f)); } catch {} });
          return reply(`🧹 Cache cleared. Deleted ${files.length} temp files.`);
        } catch { return reply("✅ Cache already clean."); }
      }
