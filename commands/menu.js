"use strict";
// FACELESS X MD - MENU COMPLETED - NO INDEX.JS EDIT NEEDED
// Works via onMessage - same as chatbot.js
// .menu = Video + Buttons | Click Switch Category = List

const axios = require("axios");
const MENU_VIDEO = "https://files.catbox.moe/2trg1n.mp4";

async function getVideo(){
  try{
    const r = await axios.get(MENU_VIDEO, { responseType:"arraybuffer", timeout:15000, headers:{"User-Agent":"Mozilla/5.0"} });
    const buf = Buffer.from(r.data);
    return buf.length ? buf : null;
  }catch{ return null; }
}

const CATEGORY_ROWS = [
  { title:"Fun — Fun & Games", rowId:"menu_fun" },
  { title:"General — Core & Utility", rowId:"menu_general" },
  { title:"Download — Download & Media", rowId:"menu_download" },
  { title:"Media — Media & Sticker", rowId:"menu_media" },
  { title:"Tools — Convert & Tools", rowId:"menu_tools" },
  { title:"Group — Group & Admin", rowId:"menu_group" },
  { title:"Owner — Owner & Automation", rowId:"menu_owner" },
  { title:"AI — AI & Developer", rowId:"menu_ai" },
];

async function sendMenu(sock, from, m, text, mentions){
  const video = await getVideo();
  const buttons = [
    { buttonId: "menu_switch", buttonText: { displayText: "🔄 Switch Category" }, type: 1 },
    { buttonId: "swipemenu", buttonText: { displayText: "👉 Swipe Menu" }, type: 1 },
    { buttonId: "allmenu", buttonText: { displayText: "📋 All Menu" }, type: 1 },
  ];
  try{
    if(video){
      await sock.sendMessage(from, { video, caption:text, mimetype:"video/mp4", mentions:mentions||[], footer:"FACELESS X MD • Tap Switch Category", buttons, headerType:4 }, {quoted:m});
    } else {
      await sock.sendMessage(from, { text, mentions:mentions||[], footer:"FACELESS X MD", buttons, headerType:1 }, {quoted:m});
    }
  }catch(e){
    console.log("[MENU BUTTON FAIL -> LIST]", e.message);
    try{
      await sock.sendMessage(from, { text, footer:"FACELESS X MD", mentions:mentions||[], title:"📁 FACELESS MENU", buttonText:"🔄 Switch Category", sections:[{ title:"Categories", rows:CATEGORY_ROWS }] }, {quoted:m});
    }catch{
      await sock.sendMessage(from, { text, mentions:mentions||[] }, {quoted:m});
    }
  }
}

const MENU = {
  name: "menu",
  aliases: ["help","commands","all","list"],
  desc: "Show all commands - KRONOS style, no index edit",
  category: "Main",
  ownerOnly: false,

  // --- THIS IS THE MAGIC: No index.js edit. Loader calls onMessage like chatbot ---
  onMessage: async (ctx) => {
    try{
      const { sock, m, from, sender } = ctx || {};
      if(!sock || !m || m.key?.fromMe) return false;
      const listId = m.message?.listResponseMessage?.singleSelectReply?.selectedRowId;
      const btnId = m.message?.buttonsResponseMessage?.selectedButtonId;
      const clicked = listId || btnId;
      if(!clicked) return false;

      if(clicked==="menu_switch"){
        await sock.sendMessage(from, {
          text: "📁 *Switch Category*\n\nSelect a category 👇",
          footer: "FACELESS X MD",
          title: "Switch Category",
          buttonText: "Select",
          sections: [{ title:"Categories", rows: CATEGORY_ROWS }]
        }, {quoted:m});
        return true;
      }
      if(clicked.startsWith("menu_") || clicked==="swipemenu" || clicked==="allmenu"){
        const cat = clicked.replace("menu_","");
        await MENU.execute({ sock, m, args:[cat], from, sender, reply: async(t)=>await sock.sendMessage(from,{text:t},{quoted:m}) });
        return true;
      }
      return false;
    }catch(e){ console.log("[MENU CLICK]", e.message); return false; }
  },

  execute: async (a,b,c) => {
    let sock,m,args,from,sender,reply,config;
    if(a && a.sock){ ({sock,m,args=[],from,sender,reply,config}=a); }
    else { sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.chat||m?.from; sender=ctx.sender||m?.sender; reply=ctx.reply||m?.reply; config=ctx.config; }
    if(!reply) reply=async(txt)=>await sock.sendMessage(from,{text:txt},{quoted:m});
    const prefix = config?.prefix || globalThis.botPrefix || ".";
    const sub = (args[0]||"").toLowerCase();
    const mentions = sender ? [sender] : [];
    const uptime = process.uptime ? `${Math.floor(process.uptime()/60)}m` : "0m";

    if(sub==="group") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 👥 *GROUP MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .leave [confirm] - Bot leaves\n┃ ├╼⟡ .lock / .unlock / .open / .close\n┃ ├╼⟡ .promote @user - Make admin\n┃ ├╼⟡ .tagall [text] - Tag all\n┃ ├╼⟡ .revoke [confirm] - New link\n┃ ├╼⟡ .setname <name> / .setdesc <text>\n┃ ├╼⟡ .setgcpfp - Group pic\n┃ ├╼⟡ .statusmode warn/kick/delete/off\n┃ ├╼⟡ .welcome / .goodbye - Auto info\n┃ ├╼⟡ .gcstatus <text> - Group status\n┃ └╼⟡ .add @user - Exempt inactive\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="mute") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🔇 *MUTE MENU - 8*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .mute @user [10m] / .unmute @user\n┃ ├╼⟡ .mutelist - See muted\n┃ ├╼⟡ .mute warn / unwarn / warnlist\n┃ └╼⟡ .mute kick on/off / delete on/off\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="media") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎬 *MEDIA MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .media yt / ytmp3 / tiktok / ig / fb / twitter\n┃ ├╼⟡ .media song / image / wallpaper / meme / gif\n┃ ├╼⟡ .media sticker / toimg / tovideo / toaudio / tovoice\n┃ ├╼⟡ .media mp3 / mp4 / qr / screenshot\n┃ ├╼⟡ .sticker cat / dog / anime / waifu\n┃ ├╼⟡ .video funny / cat / dog / search\n┃ └╼⟡ .reaction hug @user / pat / dance\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="tools") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🛠️ *TOOLS MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .tools qr / shorten / translate / calc\n┃ ├╼⟡ .tools weather Lagos / screenshot / whois / ip\n┃ ├╼⟡ .tools password / uuid / base64 / binary\n┃ ├╼⟡ .tools upper / lower / count / time / date\n┃ ├╼⟡ .tools currency / dictionary / bible / news\n┃ └╼⟡ .tools joke / quote / meme / poll\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="owner") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 👑 *OWNER MENU - 40*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .owner restart / shutdown / ping / uptime\n┃ ├╼⟡ .owner mode public/private\n┃ ├╼⟡ .owner broadcast / bgroup / bstatus\n┃ ├╼⟡ .private / .public / .modest / .mode\n┃ ├╼⟡ .setpp / .addsudo / .desudo / .listsudo\n┃ └╼⟡ .ownerprivacy show / setup private\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="download") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 📥 *DOWNLOAD MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .download youtube / ytaudio / song\n┃ ├╼⟡ .download tiktok / twitter / instagram / facebook\n┃ ├╼⟡ .download image / wallpaper / meme / gif\n┃ ├╼⟡ .download sticker / thumbnail / qr / file\n┃ └╼⟡ .play <name> - Play music\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="sticker") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 😎 *STICKER MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .sticker - Reply image = sticker\n┃ ├╼⟡ .sticker cat / dog / anime / waifu\n┃ ├╼⟡ .sticker happy / sad / love / angry\n┃ └╼⟡ .sticker hug / pat / dance / hello / bye\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="video") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎬 *VIDEO MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .video funny / cat / dog / anime / nature\n┃ ├╼⟡ .video search <name> / .video random\n┃ └╼⟡ .video space / ocean / city / football\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="reaction") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 😀 *REACTION MENU - 30*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .reaction hug @user / pat / poke\n┃ ├╼⟡ .reaction laugh / cry / love / dance\n┃ └╼⟡ .reaction hello / bye / birthday / sorry\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="fun") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🎮 *FUN MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .joke / .quote / .meme\n┃ ├╼⟡ .reaction hug @user\n┃ └╼⟡ .video funny / cat / dog\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="ai") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 🤖 *AI MENU*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .chatbot on / off - DM + Group chatbot\n┃ ├╼⟡ .chatbot voice on - VN replies\n┃ ├╼⟡ .chatbot forget - Clear memory\n┃ └╼⟡ .chatbot vn hello - Force VN\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="general") return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍\n┃ 📁 *GENERAL*\n┃ ✧ *FACELESS X MD*\n┗━━━━━━━━━━━━━━━━━❍\n┃\n┃ ├╼⟡ .menu • .ping • .uptime\n┃ ├╼⟡ .owner • .save • .sticker\n┃ └╼⟡ .play <name> • .download\n┗━━━━━━━━━━━━━━━━━❍`,mentions);
    if(sub==="swipemenu" || sub==="swipe"){
      const cats=[["fun","Fun"],["general","General"],["download","Download"],["media","Media"],["tools","Tools"],["group","Group"],["owner","Owner"],["ai","AI"]];
      for(const [id,title] of cats){ await sock.sendMessage(from,{text:`📁 ${title}\n\nType: ${prefix}menu ${id}`}); await new Promise(r=>setTimeout(r,300)); }
      return;
    }
    if(sub==="allmenu" || sub==="all"){
      const allSubs=["general","group","mute","download","media","tools","owner","ai","fun","sticker","video","reaction"];
      for(const s of allSubs){ await MENU.execute({sock,m,args:[s],from,sender,reply,config}); await new Promise(r=>setTimeout(r,400)); }
      return;
    }

    // MAIN MENU
    return sendMenu(sock,from,m,`┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *MAIN MENU*
┃ ✧ *FACELESS X MD*
┃ 👋 Hi @${sender ? sender.split("@")[0] : "User"}
┃ ⚡ Prefix: ${prefix} • ⏱️ Uptime: ${uptime}
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *📋 MAIN*
┃ ├╼⟡ .menu - This menu
┃ ├╼⟡ .menu group / mute / media / tools / owner
┃ ├╼⟡ .menu download / sticker / video / reaction
┃ └╼⟡ .menu fun / ai / general
┃
┃ *👥 GROUP - 14* • *🔇 MUTE - 8*
┃ ├╼⟡ .tagall • .promote • .lock / .unlock
┃ ├╼⟡ .mute @user • .gcstatus <text>
┃ └╼⟡ .add @user - Exempt inactive
┃
┃ *📥 DOWNLOAD* • *🎬 MEDIA - 20*
┃ ├╼⟡ .download youtube / song / tiktok
┃ ├╼⟡ .play <name> - Play music
┃ ├╼⟡ .media yt / sticker / toimg / tovideo
┃ └╼⟡ .sticker • .video search • .reaction hug
┃
┃ *🛠️ TOOLS - 30* • *🤖 AI*
┃ ├╼⟡ .tools qr / translate / calc / weather
┃ ├╼⟡ .chatbot on / off / voice on
┃ └╼⟡ .chatbot vn hello - Voice note
┃
┃ *👑 OWNER - 40*
┃ ├╼⟡ .owner help • .private / .public
┃ └╼⟡ .setpp / .addsudo / .listsudo
┗━━━━━━━━━━━━━━━━━❍
┃ ⚠️ Tap Switch Category below
┃ ✅ TOTAL = 200+ CMDS
┗━━━━━━━━━━━━━━━━━❍
┃ *FACELESS IS TECH*
┗━━━━━━━━━━━━━━━━━❍
POWER BY FACELESS TECH`,mentions);
  }
};

module.exports = MENU;
