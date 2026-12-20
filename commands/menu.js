"use strict";
// FACELESS X MD - MENU COMPLETED - KRONOS STYLE + ALL YOUR OLD MENUS
// .menu = Video + Buttons [Switch Category | Swipe Menu | All Menu]
// .menu group/mute/media/tools/owner/download/sticker/video/reaction/fun/ai = full lists

const axios = require("axios");
const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

async function getVideo(){
  try{
    const r = await axios.get(MENU_VIDEO, { responseType:"arraybuffer", timeout:15000, headers:{"User-Agent":"Mozilla/5.0"} });
    const buf = Buffer.from(r.data);
    return buf.length ? buf : null;
  }catch(e){ console.log("[MENU VIDEO FAIL]", e.message); return null; }
}

// Send with buttons, fallback to list, fallback to plain text - so it MUST show
async function sendMenu(sock, from, m, reply, text, mentions, prefix){
  const video = await getVideo();
  const buttons = [
    { buttonId: "menu_switch", buttonText: { displayText: "🔄 Switch Category" }, type: 1 },
    { buttonId: "swipemenu", buttonText: { displayText: "👉 Swipe Menu" }, type: 1 },
    { buttonId: "allmenu", buttonText: { displayText: "📋 All Menu" }, type: 1 },
  ];
  const sections = [{ title:"Categories", rows: [
    { title:"Fun — Fun & Games", rowId:"menu_fun" },
    { title:"General — Core & Utility", rowId:"menu_general" },
    { title:"Download — Download & Media", rowId:"menu_download" },
    { title:"Media — Media & Sticker", rowId:"menu_media" },
    { title:"Tools — Convert & Tools", rowId:"menu_tools" },
    { title:"Group — Group & Admin", rowId:"menu_group" },
    { title:"Owner — Owner & Automation", rowId:"menu_owner" },
    { title:"AI — AI & Developer", rowId:"menu_ai" },
  ]}];
  try{
    if(video){
      await sock.sendMessage(from, { video, caption:text, mimetype:"video/mp4", mentions:mentions||[], footer:"FACELESS X MD • Tap Switch Category", buttons, headerType:4 }, {quoted:m});
    } else {
      await sock.sendMessage(from, { text, mentions:mentions||[], footer:"FACELESS X MD", buttons, headerType:1 }, {quoted:m});
    }
    return;
  }catch(e){
    console.log("[MENU BUTTON FAIL -> LIST]", e.message);
    try{
      await sock.sendMessage(from, { text, footer:"FACELESS X MD", mentions:mentions||[], title:"📁 FACELESS MENU", buttonText:"🔄 Switch Category", sections }, {quoted:m});
      return;
    }catch(e2){
      await sock.sendMessage(from, { text, mentions:mentions||[] }, {quoted:m});
    }
  }
}

module.exports = {
  name: "menu",
  aliases: ["help","commands","all","list"],
  desc: "Show all commands - KRONOS style completed",
  category: "Main",
  ownerOnly: false,

  // For index.js button clicks - call this if you add handler
  handleResponse: async (ctx) => {
    const { sock, m, from } = ctx;
    const id = m.message?.listResponseMessage?.singleSelectReply?.selectedRowId || m.message?.buttonsResponseMessage?.selectedButtonId || "";
    if(!id.startsWith("menu_") && id!=="swipemenu" && id!=="allmenu") return false;
    const cat = id.replace("menu_","");
    await module.exports.execute({ sock, m, args:[cat], from, sender:m.sender, reply: async(t)=>await sock.sendMessage(from,{text:t},{quoted:m}) });
    return true;
  },

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply,config;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply,config}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; config=ctx.config; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    const prefix = config?.prefix || globalThis.botPrefix || ".";
    const sub = (args[0]||"").toLowerCase();
    const name = m?.pushName || "User";
    const mentions = sender ? [sender] : [];
    const uptime = process.uptime ? `${Math.floor(process.uptime()/60)}m` : "0m";

    // ===== ALL SUB-MENUS - COMPLETED =====
    if(sub==="group") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 👥 *GROUP MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .leave [confirm] - Bot leaves\n┃ ├╼⟡ .lock - Lock group\n┃ ├╼⟡ .unlock - Unlock group\n┃ ├╼⟡ .open - Open group\n┃ ├╼⟡ .close - Close group\n┃ ├╼⟡ .promote @user - Make admin\n┃ ├╼⟡ .demote @user - Remove admin\n┃ ├╼⟡ .tagall [text] - Tag all\n┃ ├╼⟡ .revoke [confirm] - New link\n┃ ├╼⟡ .setname <name> - Group name\n┃ ├╼⟡ .setdesc <text> - Group desc\n┃ ├╼⟡ .setgcpfp - Group pic (reply image)\n┃ ├╼⟡ .statusmode warn/kick/delete/off\n┃ ├╼⟡ .welcome - Auto welcome info\n┃ ├╼⟡ .goodbye - Auto goodbye info\n┃ ├╼⟡ .gcstatus <text> - Group status\n┃ └╼⟡ .add @user - Exempt from inactive tag\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="mute") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTE MENU - 8*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .mute @user [10m] - Mute\n┃ ├╼⟡ .unmute @user - Unmute\n┃ ├╼⟡ .mutelist - See muted\n┃ ├╼⟡ .mute warn @user - Warn (3 = auto mute 1h)\n┃ ├╼⟡ .mute unwarn @user - Clear warns\n┃ ├╼⟡ .mute warnlist - See warns\n┃ ├╼⟡ .mute kick on/off - Muted talk 3x = kick\n┃ └╼⟡ .mute delete on/off - Delete muted msgs\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="media") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎬 *MEDIA MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ *MEDIA - 20*\n┃ ├╼⟡ .media yt <link> - YouTube video\n┃ ├╼⟡ .media ytmp3 <link> - YouTube audio\n┃ ├╼⟡ .media tiktok <link> - TikTok\n┃ ├╼⟡ .media ig <link> - Instagram\n┃ ├╼⟡ .media fb <link> - Facebook\n┃ ├╼⟡ .media twitter <link> - Twitter\n┃ ├╼⟡ .media song <name> - Song\n┃ ├╼⟡ .media image <name> - Image\n┃ ├╼⟡ .media wallpaper <name> - Wallpaper\n┃ ├╼⟡ .media sticker - Image to sticker\n┃ ├╼⟡ .media toimg - Sticker to image\n┃ ├╼⟡ .media tovideo - Sticker to video\n┃ ├╼⟡ .media toaudio - Video to audio\n┃ ├╼⟡ .media tovoice - Audio to voice note\n┃ ├╼⟡ .media meme <text> - Meme\n┃ ├╼⟡ .media gif <name> - GIF\n┃ ├╼⟡ .media mp3 <link> - MP3\n┃ ├╼⟡ .media mp4 <link> - MP4\n┃ ├╼⟡ .media qr <text> - QR\n┃ └╼⟡ .media screenshot <link> - Screenshot\n┃\n┃ *STICKER - 30*\n┃ ├╼⟡ .sticker - Reply image = sticker\n┃ ├╼⟡ .sticker cat / dog / anime / waifu\n┃ ├╼⟡ .sticker happy / sad / love / angry\n┃ ├╼⟡ .sticker hug / pat / dance / hello / bye\n┃ └╼⟡ .sticker meme / funny / cool / fire / random\n┃\n┃ *VIDEO - 30*\n┃ ├╼⟡ .video funny / cat / dog / anime\n┃ ├╼⟡ .video nature / space / ocean / city\n┃ ├╼⟡ .video football / dance / music / love\n┃ ├╼⟡ .video search <name> - Search video\n┃ └╼⟡ .video random - Random video\n┃\n┃ *REACTION - 30*\n┃ ├╼⟡ .reaction hug @user\n┃ ├╼⟡ .reaction pat / poke / dance @user\n┃ └╼⟡ .reaction laugh / cry / love @user\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="tools") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛠️ *TOOLS MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .tools qr <text> - Make QR\n┃ ├╼⟡ .tools shorten <link> - Short link\n┃ ├╼⟡ .tools translate <text> - Translate\n┃ ├╼⟡ .tools calc 2+2 - Calculator\n┃ ├╼⟡ .tools weather Lagos - Weather\n┃ ├╼⟡ .tools screenshot <link> - Screenshot\n┃ ├╼⟡ .tools whois <domain> - Domain info\n┃ ├╼⟡ .tools ip <ip> - IP info\n┃ ├╼⟡ .tools password - Random password\n┃ ├╼⟡ .tools uuid - Random UUID\n┃ ├╼⟡ .tools base64 <text> - Encode\n┃ ├╼⟡ .tools unbase64 <code> - Decode\n┃ ├╼⟡ .tools binary <text> - To binary\n┃ ├╼⟡ .tools reverse <text> - Reverse\n┃ ├╼⟡ .tools upper <text> - UPPERCASE\n┃ ├╼⟡ .tools lower <text> - lowercase\n┃ ├╼⟡ .tools count <text> - Count chars\n┃ ├╼⟡ .tools time - Current time\n┃ ├╼⟡ .tools date - Current date\n┃ ├╼⟡ .tools currency 100 USD to NGN\n┃ ├╼⟡ .tools dictionary <word> - Meaning\n┃ ├╼⟡ .tools bible John 3:16 - Bible verse\n┃ ├╼⟡ .tools news - Latest news\n┃ ├╼⟡ .tools joke - Joke\n┃ ├╼⟡ .tools quote - Quote\n┃ ├╼⟡ .tools meme - Meme\n┃ ├╼⟡ .tools sticker - Image to sticker\n┃ ├╼⟡ .tools toimg - Sticker to image\n┃ ├╼⟡ .tools download <link> - Download image\n┃ └╼⟡ .tools poll <q> | Opt1 | Opt2 - Poll\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="owner") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 👑 *OWNER MENU - 40*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .owner restart / shutdown / ping / uptime\n┃ ├╼⟡ .owner mode public/private\n┃ ├╼⟡ .owner broadcast / bgroup / bstatus\n┃ ├╼⟡ .owner setpp / setbio / setname / setprefix\n┃ ├╼⟡ .owner block / unblock / ban / unban / banlist\n┃ ├╼⟡ .owner join <link> / leave / allgroups / invite\n┃ ├╼⟡ .owner del / eval / exec / getsession / pair\n┃ ├╼⟡ .owner autoread / autostatus on/off\n┃ ├╼⟡ .owner stats / sendto / getpp / check / backup\n┃ ├╼⟡ .owner setowner / listowner / clearcache / status\n┃ ├╼⟡ .private - Only owner fit use bot\n┃ ├╼⟡ .public - Everybody fit use bot\n┃ ├╼⟡ .modest - Groups only, no DM, no fun\n┃ ├╼⟡ .mode public/private/modest - Set mode\n┃ ├╼⟡ .setpp - Set bot pic (reply image)\n┃ ├╼⟡ .addsudo @user - Add sudo\n┃ ├╼⟡ .desudo @user - Remove sudo\n┃ ├╼⟡ .listsudo - List sudo\n┃ ├╼⟡ .ownerprivacy show - Privacy settings\n┃ ├╼⟡ .ownerprivacy setup private/public/max\n┃ └╼⟡ .ownerprivacy allow 234... - Allow DM\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="download") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 📥 *DOWNLOAD MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .download youtube <link> - YT Video\n┃ ├╼⟡ .download ytaudio <link> - YT Audio\n┃ ├╼⟡ .download song <name> - Song\n┃ ├╼⟡ .download tiktok <link> - TikTok\n┃ ├╼⟡ .download twitter <link> - X Video\n┃ ├╼⟡ .download instagram <link> - IG\n┃ ├╼⟡ .download facebook <link> - FB\n┃ ├╼⟡ .download image <name> - Image\n┃ ├╼⟡ .download wallpaper <name> - Wallpaper\n┃ ├╼⟡ .download meme - Meme\n┃ ├╼⟡ .download gif <name> - GIF\n┃ ├╼⟡ .download sticker <img URL> - Sticker\n┃ ├╼⟡ .download thumbnail <YT link> - Thumb\n┃ ├╼⟡ .download qr <text> - QR\n┃ ├╼⟡ .download file <link> - File\n┃ └╼⟡ .play <name> - Play music\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="sticker") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 😎 *STICKER MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .sticker - Reply image = sticker\n┃ ├╼⟡ .sticker cat / dog / anime / waifu\n┃ ├╼⟡ .sticker happy / sad / love / angry / laugh / cry\n┃ ├╼⟡ .sticker hug / pat / dance / hello / bye\n┃ ├╼⟡ .sticker goodmorning / goodnight / birthday\n┃ └╼⟡ .sticker funny / cool / fire / crown / food / random\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="video") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎬 *VIDEO MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .video funny / cat / dog / anime / nature\n┃ ├╼⟡ .video space / ocean / city / football / dance\n┃ ├╼⟡ .video music / motivation / love / sad / happy\n┃ ├╼⟡ .video car / bike / food / gaming / tech\n┃ ├╼⟡ .video science / animal / baby / wedding\n┃ ├╼⟡ .video travel / workout / cooking / magic\n┃ ├╼⟡ .video search <name> - Search video\n┃ └╼⟡ .video random - Random video\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="reaction") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 😀 *REACTION MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .reaction hug @user / pat / poke / highfive\n┃ ├╼⟡ .reaction wave / dance / laugh / cry / angry\n┃ ├╼⟡ .reaction smile / wink / clap / cheer / love\n┃ ├╼⟡ .reaction hello / bye / goodmorning / goodnight\n┃ └╼⟡ .reaction birthday / sorry / thankyou / slap / bonk\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="fun") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎮 *FUN MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .joke - Joke\n┃ ├╼⟡ .quote - Quote\n┃ ├╼⟡ .meme - Meme\n┃ ├╼⟡ .reaction hug @user\n┃ ├╼⟡ .sticker funny / meme\n┃ └╼⟡ .video funny / cat / dog\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="ai") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🤖 *AI MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .chatbot on / off - DM + Group chatbot\n┃ ├╼⟡ .chatbot voice on - VN replies\n┃ ├╼⟡ .chatbot mimic on - Talk like you\n┃ ├╼⟡ .chatbot forget - Clear memory\n┃ ├╼⟡ .chatbot status - Status\n┃ └╼⟡ .chatbot vn hello - Force VN\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="general") return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍\n┃ 📁 *GENERAL — CORE & UTILITY*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .menu - Main menu\n┃ ├╼⟡ .ping - Speed\n┃ ├╼⟡ .uptime - Uptime\n┃ ├╼⟡ .owner - Owner info\n┃ ├╼⟡ .save - Save status\n┃ └╼⟡ .sticker - Sticker\n┗━━━━━━━━━━━━━━━━━❍`,mentions,prefix);
    if(sub==="swipemenu" || sub==="swipe"){
      const cats=[["fun","Fun & Games"],["general","General"],["download","Download"],["media","Media"],["tools","Tools"],["group","Group"],["owner","Owner"],["ai","AI"]];
      for(const [id,title] of cats){
        await sock.sendMessage(from,{text:`📁 ${title}\n\nType: ${prefix}menu ${id}`});
        await new Promise(r=>setTimeout(r,300));
      }
      return;
    }
    if(sub==="allmenu" || sub==="all"){
      // Send all categories one by one - completed
      const allSubs=["general","group","mute","download","media","tools","owner","ai","fun","sticker","video","reaction"];
      for(const s of allSubs){ await module.exports.execute({sock,m,args:[s],from,sender,reply,config}); await new Promise(r=>setTimeout(r,400)); }
      return;
    }

    // ===== MAIN MENU - COMPLETED =====
    return sendMenu(sock,from,m,reply,`┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *MAIN MENU*
┃ ✧ *FACELESS X MD*
┃ 👋 Hi @${sender ? sender.split("@")[0] : "User"}
┃ ⚡ Prefix: ${prefix} • ⏱️ Uptime: ${uptime}
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *📋 MAIN*
┃ ├╼⟡ .menu - This menu
┃ ├╼⟡ .menu group - Group menu
┃ ├╼⟡ .menu mute - Mute menu (8)
┃ ├╼⟡ .menu media - Media menu
┃ ├╼⟡ .menu tools - Tools menu (30)
┃ ├╼⟡ .menu download - Download menu
┃ ├╼⟡ .menu sticker - Sticker menu
┃ ├╼⟡ .menu video - Video menu
┃ ├╼⟡ .menu reaction - Reaction menu
┃ ├╼⟡ .menu fun - Fun menu
┃ ├╼⟡ .menu ai - AI menu
┃ └╼⟡ .menu owner - Owner menu (40)
┃
┃ *👥 GROUP - 14*
┃ ├╼⟡ .leave [confirm] - Bot leaves
┃ ├╼⟡ .lock / .unlock / .open / .close
┃ ├╼⟡ .promote @user - Make admin
┃ ├╼⟡ .tagall [text] - Tag all
┃ ├╼⟡ .revoke [confirm] - New link
┃ ├╼⟡ .setname <name> / .setdesc <text>
┃ ├╼⟡ .setgcpfp - Group pic
┃ ├╼⟡ .statusmode warn/kick/delete/off
┃ ├╼⟡ .welcome / .goodbye - Auto info
┃ └╼⟡ .gcstatus <text> - Group status
┃
┃ *🔇 MUTE - 8*
┃ ├╼⟡ .mute @user [10m] / .unmute @user
┃ ├╼⟡ .mutelist - See muted
┃ ├╼⟡ .mute warn / unwarn / warnlist
┃ └╼⟡ .mute kick on/off / delete on/off
┃
┃ *📥 DOWNLOAD*
┃ ├╼⟡ .download youtube / ytaudio / song
┃ ├╼⟡ .download tiktok / twitter / instagram / facebook
┃ ├╼⟡ .download image / wallpaper / meme / gif
┃ └╼⟡ .play <name> - Play music
┃
┃ *🎬 MEDIA - 20*
┃ ├╼⟡ .media yt / ytmp3 / tiktok / ig / fb / twitter
┃ ├╼⟡ .media song / image / wallpaper / meme / gif
┃ ├╼⟡ .media sticker / toimg / tovideo / toaudio / tovoice
┃ └╼⟡ .media mp3 / mp4 / qr / screenshot
┃
┃ *😎 STICKER - 30*
┃ ├╼⟡ .sticker - Reply image = sticker
┃ ├╼⟡ .sticker cat / dog / anime / waifu
┃ ├╼⟡ .sticker happy / sad / love / angry
┃ └╼⟡ .sticker hug / pat / dance / hello / bye
┃
┃ *🎬 VIDEO - 30*
┃ ├╼⟡ .video funny / cat / dog / anime / nature
┃ ├╼⟡ .video search <name> / .video random
┃ └╼⟡ .video space / ocean / city / football
┃
┃ *😀 REACTION - 30*
┃ ├╼⟡ .reaction hug @user / pat / poke
┃ └╼⟡ .reaction laugh / cry / love / dance
┃
┃ *🛠️ TOOLS - 30*
┃ ├╼⟡ .tools qr / shorten / translate / calc
┃ ├╼⟡ .tools weather / screenshot / whois / ip
┃ ├╼⟡ .tools password / uuid / base64 / binary
┃ ├╼⟡ .tools currency / dictionary / bible / news
┃ └╼⟡ .tools joke / quote / meme / poll
┃
┃ *🤖 AI*
┃ ├╼⟡ .chatbot on / off / voice on / status
┃ └╼⟡ .chatbot vn hello - Voice note
┃
┃ *👑 OWNER - 40 + PRIVACY*
┃ ├╼⟡ .owner help - All 40 owner cmds
┃ ├╼⟡ .private / .public / .modest / .mode
┃ ├╼⟡ .setpp / .addsudo / .desudo / .listsudo
┃ └╼⟡ .ownerprivacy show / setup private
┗━━━━━━━━━━━━━━━━━❍
┃ ⚠️ Tap Switch Category below or type .menu <category>
┃ ✅ TOTAL = 200+ CMDS
┗━━━━━━━━━━━━━━━━━❍
┃ *FACELESS IS TECH*
┗━━━━━━━━━━━━━━━━━❍
POWER BY FACELESS TECH`,mentions,prefix);
  }
};
