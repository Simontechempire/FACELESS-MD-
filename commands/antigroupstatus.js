const fs = require("fs");
const path = require("path");
const DIR = path.join(__dirname, "..", "database");
function digits(v){ return String(v||"").split(":")[0].replace(/\D/g,""); }
function getFile(botId){ return path.join(DIR, `antigroupstatus_${digits(botId)}.json`); }
function load(botId){ try{ const f=getFile(botId); if(!fs.existsSync(f)) return {}; return JSON.parse(fs.readFileSync(f,"utf8")); }catch{ return {}; } }
function save(botId,d){ fs.mkdirSync(DIR,{recursive:true}); fs.writeFileSync(getFile(botId), JSON.stringify(d,null,2)); }
const fmt = (msg) => `╭─❏ 「 ANTIGROUPSTATUS」\n│ ${msg}\n╰───────────────\n> ©𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 𝐅𝐚𝐜𝐞𝐥𝐞𝐬𝐬`;
const validModes = ['off', 'warn', 'kick', 'delete'];
function resolveBotId(sock, extra){
  return digits(sock?.user?.id) || digits(sock?.sessionBotId) || digits(extra?.botId) || digits(extra?.number) || digits(extra?.config?.botId);
}
module.exports = {
  name: 'antigroupstatus',
  aliases: ['antigcstatus', 'ags', 'nogroupstatus', 'blockgcstatus'],
  description: 'Toggle anti-group-status protection. Usage: .antigroupstatus warn|kick|delete|off',
  execute: async ({sock, m, from, sender, senderJid, args, number, botId, isOwner, isSessionOwner, config, reply, prefix})=>{
    try{
      const chat = from || m.key?.remoteJid;
      const pfx = prefix || ".";
      if(!chat?.endsWith('@g.us')) return reply(fmt('This command is for groups only.'));
      const myBotId = resolveBotId(sock, {botId, number, config});
      if(!myBotId) return reply(fmt('Bot identity unavailable.'));
      const val = (args[0] || '').toLowerCase();
      const db = load(myBotId);
      const current = db[chat]?.mode || 'off';
      const normalised =
        ['on','enable','enabled','activate','true','1','yes'].includes(val) ? 'delete' :
        ['disable','disabled','deactivate','false','0','no','stop'].includes(val) ? 'off' : val;
      if(!normalised){
        const modeLabel = current==='warn' ? 'WARN ⚠️' : current==='kick' ? 'KICK 🚫' : current==='delete' ? 'DELETE 🗑️' : 'OFF ❌';
        return reply(fmt(
          `Status: *${modeLabel}*\n│ \n│ Watches this group for group\n│ statuses and punishes non-admins\n│ who post one.\n│ \n│ Usage:\n│ *${pfx}antigroupstatus warn*   → warn first, kick on repeat\n│ *${pfx}antigroupstatus kick*   → delete + instant kick\n│ *${pfx}antigroupstatus delete* → delete only, no punishment\n│ *${pfx}antigroupstatus off*    → disable`
        ));
      }
      if(!validModes.includes(normalised)) return reply(fmt(`Invalid option: *${val}*\n│ Use: *warn*, *kick*, *delete*, or *off*`));
      if(current===normalised) return reply(fmt(`Antigroupstatus is already *${normalised.toUpperCase()}*. Pay attention.`));
      db[chat] = { ...(db[chat]||{}), mode: normalised, enabled: normalised!=="off" };
      save(myBotId, db);
      const warnLimit = 3;
      const desc =
        normalised==='off' ? 'Anti-Group Status *DISABLED ❌*\n│ Group statuses are now allowed.' :
        normalised==='warn' ? `Anti-Group Status set to *WARN ⚠️*\n│ Message deleted + sender warned.\n│ At *${warnLimit}* warns they're auto-kicked.` :
        normalised==='kick' ? 'Anti-Group Status set to *KICK 🚫*\n│ Non-admins posting = Instant kick.' :
        'Anti-Group Status set to *DELETE 🗑️*\n│ Message deleted, no warning or kick.';
      return reply(fmt(desc));
    }catch(e){ console.error("[AGS]",e); try{ return reply(fmt('Command failed.')); }catch{} }
  }
};
