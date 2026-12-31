"use strict";
// Commands/fakechat.js - NEW WHATSAPP UPDATE 2026 - Real Chat
// .fakechat Name | message | reply
// .fakechat Ada | I miss you --dark --verified --theme emerald
// .fakechat Ada | Hi | Heyy --theme pink --time 22:15 --blue

const sharp = require("sharp");

function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
function wrapText(text, max=36){
  const words=String(text).split(" "); const lines=[]; let line="";
  for(const w of words){ if((line+" "+w).trim().length>max){ lines.push(line.trim()); line=w; } else line+=" "+w; }
  if(line.trim()) lines.push(line.trim()); return lines.slice(0,6);
}
const AVATAR_COLORS=["#25D366","#00A884","#8E24AA","#E91E63","#FF9800","#3F51B5","#009688","#FF5722"];
function getAvatarColor(name){ let h=0; for(let c of name) h+=c.charCodeAt(0); return AVATAR_COLORS[h%AVATAR_COLORS.length]; }

// NEW WhatsApp Themes - 2026 Update
const THEMES={
  emerald:{ my:"#D9FDD3", myDark:"#005C4B", other:"#FFFFFF", otherDark:"#202C33" },
  pink:{ my:"#FFD6E0", myDark:"#5C2A3A", other:"#FFFFFF", otherDark:"#202C33" },
  blue:{ my:"#D6E8FF", myDark:"#2A4A7A", other:"#FFFFFF", otherDark:"#202C33" },
  purple:{ my:"#E8D5FF", myDark:"#4A2A6A", other:"#FFFFFF", otherDark:"#202C33" },
  green:{ my:"#D9FDD3", myDark:"#005C4B", other:"#FFFFFF", otherDark:"#202C33" },
  yellow:{ my:"#FFF2B2", myDark:"#5A4A00", other:"#FFFFFF", otherDark:"#202C33" },
};

module.exports={
  name:"fakechat",
  aliases:["fake","fakechatmaker","fchat"],
  desc:"Fake Chat - NEW WhatsApp Update 2026 - Real Look",
  category:"Fun",
  ownerOnly:false,
  execute: async (a,b,c)=>{
    let sock,m,args,from,reply;
    if(a&&a.sock) ({sock,m,args=[],from,reply}=a);
    else{ sock=a; m=b; const ctx=c||{}; args=ctx.args||[]; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if(!reply) reply=async(t)=>sock.sendMessage(from,{text:t},{quoted:m});

    let input=args.join(" ").trim();
    if(!input||!input.includes("|")){
      return reply(
        `💬 *FAKE CHAT - NEW WHATSAPP 2026 ✨*\n\n`+
        `*Basic:*\n.fakechat Ada | I miss you\n\n`+
        `*With reply:*\n.fakechat Ada | I miss you | I miss you too\n\n`+
        `*NEW Update Options:*\n`+
        `--dark = Dark mode (new)\n`+
        `--verified = Verified ✓\n`+
        `--blue = Blue ticks\n`+
        `--typing = typing...\n`+
        `--theme emerald / pink / blue / purple / yellow\n`+
        `--time 22:15 = Custom time\n`+
        `--online / --offline / --lastseen\n\n`+
        `*Examples:*\n.fakechat Ada | I love you | I love you too --theme pink --dark --verified\n`+
        `.fakechat Boss | Salary? | Yes 500k --theme emerald --blue --time 22:15`
      );
    }

    // Parse options
    const isDark=input.includes("--dark");
    const isVerified=input.includes("--verified");
    const isBlueTick=input.includes("--blue");
    const isTyping=input.includes("--typing");
    const isOffline=input.includes("--offline");
    const isLastSeen=input.includes("--lastseen");
    let themeName="emerald";
    const themeMatch=input.match(/--theme\s+(\w+)/);
    if(themeMatch) themeName=themeMatch[1].toLowerCase();
    let customTime=null;
    const timeMatch=input.match(/--time\s+(\d{1,2}:\d{2})/);
    if(timeMatch) customTime=timeMatch[1];
    input=input.replace(/--\w+(\s+\d{1,2}:\d{2})?/g,"").replace(/--theme\s+\w+/g,"").trim();

    const [nameRaw,msg1Raw,msg2Raw,msg3Raw]=input.split("|").map(s=>s.trim());
    const name=nameRaw||"Contact";
    const msg1=msg1Raw||"Hello";
    const msg2=msg2Raw||"";
    const msg3=msg3Raw||"";
    const time=customTime||new Date().toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
    const initial=(name[0]||"C").toUpperCase();
    const avatarColor=getAvatarColor(name);
    const theme=THEMES[themeName]||THEMES.emerald;

    // NEW WhatsApp 2026 Colors
    const BG=isDark?"#0B141A":"#EFEAE2";
    const HEADER=isDark?"#0B141A":"#FFFFFF";
    const HEADER_TEXT=isDark?"#E9EDEF":"#111B21";
    const HEADER_SUB=isDark?"#8696A0":"#667781";
    const BUBBLE_LEFT=isDark?theme.otherDark:theme.other;
    const BUBBLE_RIGHT=isDark?theme.myDark:theme.my;
    const TEXT_COLOR=isDark?"#E9EDEF":"#111B21";
    const TIME_COLOR=isDark?"#8696A0":"#667781";
    const DIVIDER_BG=isDark?"#182229":"#FFFFFF";
    const INPUT_BG=isDark?"#0B141A":"#FFFFFF";
    const STATUS_TEXT=isTyping?"typing...":isOffline?"offline":isLastSeen?"last seen today at "+time:"online";
    const STATUS_COLOR=isTyping?"#25D366":HEADER_SUB;
    const TICK=isBlueTick?"#53BDEB":TIME_COLOR;

    const lines1=wrapText(msg1);
    const lines2=msg2?wrapText(msg2):[];
    const lines3=msg3?wrapText(msg3):[];
    const h1=28+lines1.length*24+20;
    const h2=msg2?28+lines2.length*24+20:0;
    const h3=msg3?28+lines3.length*24+20:0;

    // Layout: StatusBar 30 + Header 72 + Date 40 + Encrypted 36 + Bubbles + Input 70
    const startY=30+72+40+36+10;
    const totalHeight=startY+h1+12+h2+(msg2?12:0)+h3+(msg3?12:0)+80;

    const bubble1=lines1.map((l,i)=>`<text x="34" y="${startY+14+i*24}" font-family="Arial" font-size="21" fill="${TEXT_COLOR}">${esc(l)}</text>`).join("");
    const bubble2=lines2.map((l,i)=>`<text x="392" y="${startY+h1+26+i*24}" font-family="Arial" font-size="21" fill="${TEXT_COLOR}">${esc(l)}</text>`).join("");
    const bubble3=lines3.map((l,i)=>`<text x="34" y="${startY+h1+h2+38+i*24}" font-family="Arial" font-size="21" fill="${TEXT_COLOR}">${esc(l)}</text>`).join("");
    const verifiedBadge=isVerified?`<circle cx="${112+name.length*13+16}" cy="62" r="10" fill="#00A884"/><text x="${112+name.length*13+16}" y="66" text-anchor="middle" font-family="Arial" font-size="11" fill="white">✓</text>`:"";

    const svg=`
    <svg width="750" height="${totalHeight}" xmlns="http://www.w3.org/2000/svg">
      <rect width="750" height="${totalHeight}" fill="${BG}"/>
      <!-- NEW Status Bar -->
      <rect width="750" height="30" fill="${isDark?"#0B141A":"#FFFFFF"}"/>
      <text x="20" y="21" font-family="Arial" font-size="16" font-weight="bold" fill="${HEADER_TEXT}">${time}</text>
      <text x="730" y="21" text-anchor="end" font-family="Arial" font-size="14" fill="${HEADER_TEXT}">📶 📡 🔋</text>

      <!-- NEW Header - White / Dark, NOT old green -->
      <rect y="30" width="750" height="72" fill="${HEADER}"/>
      <text x="16" y="78" font-family="Arial" font-size="28" fill="${HEADER_TEXT}">‹</text>
      <circle cx="62" cy="66" r="24" fill="${avatarColor}"/>
      <text x="62" y="74" text-anchor="middle" font-family="Arial" font-size="24" font-weight="bold" fill="white">${esc(initial)}</text>
      <text x="100" y="62" font-family="Arial" font-size="23" font-weight="bold" fill="${HEADER_TEXT}">${esc(name)}</text>
      ${verifiedBadge}
      <text x="100" y="86" font-family="Arial" font-size="15" fill="${STATUS_COLOR}">${esc(STATUS_TEXT)}</text>
      <text x="620" y="76" font-family="Arial" font-size="20" fill="${HEADER_TEXT}">📹   📞</text>

      <!-- Date Divider - NEW -->
      <rect x="310" y="${30+72+8}" width="130" height="28" rx="14" fill="${DIVIDER_BG}"/>
      <text x="375" y="${30+72+27}" text-anchor="middle" font-family="Arial" font-size="14" fill="${HEADER_SUB}">TODAY</text>

      <!-- Encryption - NEW -->
      <rect x="125" y="${30+72+40+4}" width="500" height="26" rx="13" fill="${isDark?"#182229":"#FDF3C6"}"/>
      <text x="375" y="${30+72+40+21}" text-anchor="middle" font-family="Arial" font-size="13" fill="${HEADER_SUB}">🔒 Messages are end-to-end encrypted</text>

      <!-- Bubble 1 - Left -->
      <rect x="18" y="${startY}" width="360" height="${h1}" rx="16" fill="${BUBBLE_LEFT}"/>
      ${bubble1}
      <text x="340" y="${startY+h1-8}" font-family="Arial" font-size="13" fill="${TIME_COLOR}">${time}</text>

      <!-- Bubble 2 - Right -->
      ${msg2?`<rect x="372" y="${startY+h1+12}" width="360" height="${h2}" rx="16" fill="${BUBBLE_RIGHT}"/>${bubble2}<text x="700" y="${startY+h1+12+h2-8}" text-anchor="end" font-family="Arial" font-size="13" fill="${TIME_COLOR}">${time} </text><text x="714" y="${startY+h1+12+h2-8}" font-family="Arial" font-size="13" fill="${TICK}">✓✓</text>`:""}

      <!-- Bubble 3 - Left -->
      ${msg3?`<rect x="18" y="${startY+h1+h2+24}" width="360" height="${h3}" rx="16" fill="${BUBBLE_LEFT}"/>${bubble3}<text x="340" y="${startY+h1+h2+24+h3-8}" font-family="Arial" font-size="13" fill="${TIME_COLOR}">${time}</text>`:""}

      <!-- NEW Bottom Bar - 2026 -->
      <rect y="${totalHeight-68}" width="750" height="68" fill="${INPUT_BG}"/>
      <text x="20" y="${totalHeight-28}" font-family="Arial" font-size="24" fill="${HEADER_SUB}">+</text>
      <rect x="58" y="${totalHeight-54}" width="560" height="40" rx="20" fill="${isDark?"#2A3942":"#F0F2F5"}"/>
      <text x="76" y="${totalHeight-28}" font-family="Arial" font-size="17" fill="#8696A0">Message...</text>
      <text x="590" y="${totalHeight-28}" font-family="Arial" font-size="18" fill="#8696A0">😊 📎</text>
      <text x="650" y="${totalHeight-28}" font-family="Arial" font-size="22" fill="${HEADER_SUB}">📷</text>
      <text x="700" y="${totalHeight-28}" font-family="Arial" font-size="22" fill="${HEADER_SUB}">🎤</text>
    </svg>`;

    try{
      const png=await sharp(Buffer.from(svg)).png().toBuffer();
      await sock.sendMessage(from,{image:png,caption:`💬 *FAKE CHAT - NEW WHATSAPP 2026*\n👤 ${name} ${isVerified?"✓ Verified":""}\n🎨 Theme: ${themeName} | ${isDark?"Dark":"Light"}\n\nMade with .fakechat`},{quoted:m});
    }catch(e){ return reply(`❌ Fake chat failed.\n${e.message}`); }
  }
};
