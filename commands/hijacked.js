function toSC(s){
  const mp={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'}
  return String(s).toLowerCase().split('').map(c=>mp[c]||c).join('')
}

function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
function normList(list){ if(!Array.isArray(list)) return []; return list.map(x=>digits(x)); }

function getAllParticipantIds(p){
  const ids = new Set();
  const add = (v) => { const d = digits(v); if(d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if(p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if(p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}

function getAllSenderIds(m, sender){
  const ids = new Set();
  const add = (v) => { const d = digits(v); if(d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  return ids;
}

function isPairedOwner(sock, ids){
  if(!sock?.user) return false;
  return ids.has(digits(sock.user.id)) || (digits(sock.user.lid) && ids.has(digits(sock.user.lid)));
}

function isMainOwner(ids, config){
  const list = [...(config?.mainOwner||[]), process.env.MAIN_OWNER||"", process.env.OWNER_NUMBER||""].map(digits).filter(Boolean);
  for(const id of ids) if(list.includes(id)) return true;
  return false;
}

function isAnyOwner(sock, m, sender, config){
  if(m?.key?.fromMe || m?.fromMe) return true;
  if(m?.isOwner) return true;
  const ids = getAllSenderIds(m, sender);
  return isPairedOwner(sock, ids) || isMainOwner(ids, config);
}

function sleep(ms){ return new Promise(r => setTimeout(r, ms)); }
function antiBanDelay(){ return Math.floor(Math.random() * 3500) + 2500; }

module.exports = {
  name: "hijacked",
  aliases: ["gc hijacked", "hijackedgc"],
  desc: " gc killer use in gc",
  category: "dm",
  ownerOnly: true,

  execute: async (a, b, c) => {
    let sock, m, args, from, sender, isOwner, config, reply, number;
    if(a && a.sock){ ({ sock, m, args=[], from, sender, isOwner, config, reply, number } = a); }
    else { sock = a; m = b; const ctx = c||{}; args = ctx.args||[]; from = ctx.from||m?.chat||m?.from; sender = ctx.sender||m?.sender; isOwner = ctx.isOwner||m?.isOwner; config = ctx.config; reply = ctx.reply||m?.reply; number = ctx.number; }
    if(!reply) reply = async (txt) => await sock.sendMessage(from, { text: txt }, { quoted: m });
    if(!config) config = { mainOwner: [] };

    const senderIds = getAllSenderIds(m, sender);
    const senderDigits = [...senderIds][0] || digits(sender);

    let targetJid = from;
    if(args[0] && args[0].endsWith("@g.us")) targetJid = args[0];
    if(!targetJid || !targetJid.endsWith("@g.us")) return reply("❌ Give me a valid group JID.\nExample: .hijacked 12034567890@g.us");

    const chat = targetJid;

    let metadata;
    try { metadata = await sock.groupMetadata(chat); }
    catch(e){ return reply("⚠️ Could not load group info. Is the bot in this group?"); }

    const participants = metadata.participants || [];
    const groupName = metadata.subject || "Unknown";

    const botIds = new Set([digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean));
    if(sock.user?.id) botIds.add(String(sock.user.id).split(":")[0].split("@")[0]);
    if(sock.user?.lid) botIds.add(String(sock.user.lid).split(":")[0].split("@")[0]);

    let isBotAdmin = false;
    for(const p of participants){
      if(p.admin === "admin" || p.admin === "superadmin"){
        const pIds = getAllParticipantIds(p);
        for(const id of botIds) if(pIds.has(id)) isBotAdmin = true;
      }
    }

    if(!isBotAdmin){
      return reply("❌ Bot is not admin. Promote the bot first, then run .hijacked again.");
    }

    const senderJid = sender?.includes("@") ? sender : senderDigits + "@s.whatsapp.net";
    const senderPn = senderDigits + "@s.whatsapp.net";

    await reply(
      `⚡ *HIJACK INITIATED*\n\n` +
      `📦 Group: *${groupName}*\n` +
      `🎯 Target: \`${chat}\`\n` +
      `👤 Promoting: \`${senderDigits}\`\n\n` +
      `🔥 Removing all admins...\n` +
      `⏱️ Completes in ~5 minutes`
    );

    // Step 1: Demote ALL admins and superadmins (except bot)
    const admins = participants.filter(p => p.admin === "admin" || p.admin === "superadmin");
    let demoted = 0;

    for(const admin of admins){
      const pIds = getAllParticipantIds(admin);

      // Skip the bot
      let isBot = false;
      for(const id of botIds) if(pIds.has(id)) isBot = true;
      if(isBot) continue;

      // Skip the sender
      let isSender = false;
      for(const id of senderIds) if(pIds.has(id)) isSender = true;
      if(isSender) continue;

      try {
        await sock.groupParticipantsUpdate(chat, [admin.id], "demote");
        demoted++;
        await sleep(antiBanDelay());
      } catch(e){
        // retry once
        try { await sleep(1000); await sock.groupParticipantsUpdate(chat, [admin.id], "demote"); demoted++; } catch(e2){}
      }
    }

    await reply(`✅ Demoted *${demoted}* admin(s).\n\n👑 Promoting sender...`);
    await sleep(antiBanDelay());

    // Step 2: Promote the sender to admin
    try {
      await sock.groupParticipantsUpdate(chat, [senderPn], "promote");
      await reply(`✅ Sender promoted to admin! 👑`);
    } catch(e){
      try { await sleep(1000); await sock.groupParticipantsUpdate(chat, [senderPn], "promote"); await reply(`✅ Sender promoted to admin! 👑`); }
      catch(e2){ await reply(`⚠️ Could not promote sender: ${e2.message}`); }
    }

    await sleep(antiBanDelay());

    // Step 3: Lock the group (only admins can send)
    try {
      await sock.groupSettingUpdate(chat, "announcement");
      await reply(`🔒 Group locked! Only admins can send messages.`);
    } catch(e){
      try { await sleep(1000); await sock.groupSettingUpdate(chat, "announcement"); await reply(`🔒 Group locked!`); }
      catch(e2){}
    }

    await sleep(antiBanDelay());

    // Step 4: Demote the bot (bot will not be admin)
    for(const p of participants){
      if(p.admin === "admin" || p.admin === "superadmin"){
        const pIds = getAllParticipantIds(p);
        let isBot = false;
        for(const id of botIds) if(pIds.has(id)) isBot = true;
        if(isBot){
          try {
            await sock.groupParticipantsUpdate(chat, [p.id], "demote");
            await reply(`🤖 Bot demoted. Bot is no longer admin.`);
          } catch(e){
            try { await sleep(1000); await sock.groupParticipantsUpdate(chat, [p.id], "demote"); } catch(e2){}
          }
          break;
        }
      }
    }

    await sleep(antiBanDelay());

    // Step 5: After 5 minutes, unlock group and demote sender
    await reply(`⏳ Hijack complete! Unlocking and demoting sender in 5 minutes...`);

    setTimeout(async () => {
      try {
        await sock.groupSettingUpdate(chat, "not_announcement");
        await sock.groupParticipantsUpdate(chat, [senderPn], "demote");
        await sock.sendMessage(chat, { text: `⚡ *HIJACK COMPLETE*\n\n🔓 Group unlocked.\n👤 Sender demoted.\n🤖 Bot is no longer admin.\n\n${toSC("hijacked")} by ${toSC("cyber")}` }, { quoted: m });
      } catch(e){}
    }, 5 * 60 * 1000);

    await reply(
      `⚡ *HIJACK DONE*\n\n` +
      `✅ All admins removed\n` +
      `✅ Sender promoted\n` +
      `✅ Group locked\n` +
      `✅ Bot demoted\n` +
      `⏳ Auto-unlock in 5 min\n\n` +
      `${toSC("unstopable")} ${toSC("hijack")} 🔥`
    );
  }
};
