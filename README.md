Here is upgraded `README.md` — copy and replace your old one:
<div align="center">

# 🤖 FACELESS X MD

### 🔥 The New Advance WhatsApp Bot — Created By **FACELESS**

![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=for-the-badge&logo=node.js)
![Baileys](https://img.shields.io/badge/Baileys-6.7.18-25D366?style=for-the-badge&logo=whatsapp)
![Status](https://img.shields.io/badge/Status-ONLINE-brightgreen?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![Version](https://img.shields.io/badge/Version-2.0-purple?style=for-the-badge)

> ⚡ Pair in 30 seconds. No coding needed.  
> 🎬 Video Menu • 🎉 Auto Welcome / Goodbye • 🛡️ Anti-Link • 🔇 Mute System • 👑 40+ Owner Cmds

**[🚀 Pair Your Bot](#-pairing) • [📋 Commands](#-commands) • [⚙️ Deploy](#-deploy) • [💬 Support](#-support)**

</div>

---

## ✨ Why FACELESS X MD?

| Feature | Details |
| :--- | :--- |
| 🎬 **Video Menu** | Animated video + full menu in one message |
| 🎉 **Auto Welcome** | Always ON — sends video when anyone joins, admin or not |
| 👋 **Auto Goodbye** | Always ON — sends video when anyone leaves |
| 🛡️ **Anti-Link / Anti-Status** | Auto delete links + group status from non-admins |
| 🔇 **Mute System** | Mute, warn, auto-mute, kick, delete muted messages |
| 🎨 **Sticker / Video / Reaction** | 30+ sticker, 30+ video, 30+ reaction commands |
| 🛠️ **Tools** | QR, weather, translate, calc, screenshot, news, meme + more |
| 👑 **Owner Control** | 40 owner commands, broadcast, eval, exec, backup |
| 🔗 **Multi-Session** | Pair multiple numbers, each with own session |
| 🌌 **Video Pairing Page** | Galaxy V2 pairing page with video background |

---

## 🚀 Pairing

### Option 1 — Pairing Website (Easiest)

1. Deploy to Render / Railway / VPS
2. Open your pairing link: `https://your-app.onrender.com`
3. Enter your WhatsApp number with country code
Example: 234807156915
4. Tap **GET PAIRING CODE**
5. On your phone: **WhatsApp → Settings → Linked Devices → Link a Device → Link with phone number instead**
6. Enter the 8-digit code — Done! ✅
7. You are now the **Owner**

### Option 2 — Pairing Code in Terminal

```bash
npm start
# Choose pairing code, enter your number, copy code to WhatsApp
---

## ⚙️ Deploy

### 📦 Install Locally
git clone https://github.com/your-username/FACELESS-MD-.git
cd FACELESS-MD-
npm install
npm start
### ☁️ Deploy to Render (Recommended)

1. Fork this repo
2. Go to https://render.com → *New Web Service*
3. Connect your repo
4. Settings:
   Build Command: npm install
   Start Command: npm start
   Environment: Node
5. Deploy → Open your `.onrender.com` link → Pair

### 🐳 Deploy to Railway / VPS
npm install
npm start
# Open http://your-ip:3000
---

## 📋 Commands

### 📋 Main
.menu - Full menu with video
.menu group - Group menu
.menu mute - Mute menu
.menu media - Media menu
.menu tools - Tools menu
.menu owner - Owner menu
### 👥 Group
.leave [confirm] - Bot leaves
.lock / .unlock - Lock / Unlock group
.open / .close - Open / Close group
.promote @user - Make admin
.tagall [text] - Tag all members
.revoke [confirm] - New invite link
.setname <name> - Change group name
.setdesc <text> - Change group desc
.setgcpfp - Change group pic (reply image)
.statusmode warn/kick/delete/off
.welcome - Auto welcome info (Always ON)
.goodbye - Auto goodbye info (Always ON)
### 🔇 Mute - 8
.mute @user [10m] - Mute user
.unmute @user - Unmute user
.mutelist - See muted users
.mute warn @user - Warn (3 = auto mute 1h)
.mute unwarn @user - Clear warns
.mute warnlist - See warns
.mute kick on/off - Muted talk 3x = kick
.mute delete on/off - Delete muted msgs
### 🎬 Media - 20
.media yt <link> - YouTube video
.media ytmp3 <link> - YouTube audio
.media tiktok <link> - TikTok
.media ig <link> - Instagram
.media fb <link> - Facebook
.media twitter <link> - Twitter
.media song <name> - Song
.media image <name> - Image
.media wallpaper <name> - Wallpaper
.media sticker - Image to sticker
.media toimg / tovideo / toaudio / tovoice
.media meme / gif / mp3 / mp4 / qr / screenshot
### 😎 Sticker - 30 | 🎬 Video - 30 | 😀 Reaction - 30
.sticker cat / dog / anime / waifu / happy / sad / love
.sticker hug / pat / dance / hello / bye / meme / funny
.video funny / cat / dog / anime / nature / space / football
.video search <name> - Search video
.video random - Random video
.reaction hug @user / pat / poke / dance / laugh / cry / love
### 🛠️ Tools - 30
.tools qr <text> - Make QR
.tools shorten <link> - Short link
.tools translate <text> - Translate
.tools calc 2+2 - Calculator
.tools weather Lagos - Weather
.tools screenshot <link> - Screenshot
.tools whois / ip / password / uuid
.tools base64 / unbase64 / binary / reverse
.tools upper / lower / count / time / date
.tools currency 100 USD to NGN
.tools dictionary <word> / bible John 3:16
.tools joke / quote / meme / news / poll
### 👑 Owner - 40
.owner help - All 40 owner cmds
.owner restart / shutdown / ping / uptime
.owner mode public/private
.owner broadcast / bgroup / bstatus
.owner setpp / setbio / setname / setprefix
.owner block / unblock / ban / unban / banlist
.owner join <link> / leave / allgroups / invite
.owner del / eval / exec / getsession / pair
.owner autoread / autostatus on/off
.owner stats / sendto / getpp / check / backup
.owner setowner / listowner / clearcache / status
.private / .public / .modest / .mode
.setpp - Set bot pic (reply image)
.addsudo / .desudo / .listsudo
.ownerprivacy show / setup private / allow 234...
> *Total: 200+ Commands*

---

## 🎉 Auto Welcome / Goodbye

No setup needed. *Always ON.*

- ✅ Sends video automatically when someone *joins*
- ✅ Sends video automatically when someone *leaves*
- ✅ Works in *every group* — bot admin or not
- ✅ No `.welcome on/off`, no `.welcome @user` needed

To change the video, edit:
Commands/welcome.js → WELCOME_VIDEO
Commands/goodbye.js → GOODBYE_VIDEO
Commands/menu.js → MENU_VIDEO
---

## 🛡️ Anti-Link / Anti-Status
.antigroupstatus on delete - Delete group status from non-admins
.antigroupstatus off - Turn off
.antigroupstatus status - Check status
Bot must be admin to delete.

---

## 📁 Project Structure
FACELESS-MD-/
├── Commands/          # All 200+ commands
│   ├── menu.js
│   ├── welcome.js
│   ├── goodbye.js
│   ├── owner.js
│   └── ...
├── Lib/
│   └── sessionManager.js
├── database/          # Auto-created JSON storage
├── pair.html          # V2 Galaxy pairing page + video BG
├── config.js
├── index.js
├── package.json
└── README.md
---

## ⚙️ Config

Edit `config.js`:
module.exports = {
  botName: "FACELESS X MD",
  prefix: ".",
  mainOwner: ["234807156915"], // Your number
  ownerName: "FACELESS"
}
---

## ❓ FAQ

*Q: Bot not responding?*  
A: Check prefix is `.`, check you paired as owner, check Render logs for errors.

*Q: Welcome not sending?*  
A: Make sure `group-participants.update` listener is in `sessionManager.js` and bot is in the group.

*Q: Code expired?*  
A: Codes expire in 60s. Tap *GET PAIRING CODE* again.

*Q: Can I use my main number?*  
A: Use a second number for bot to avoid bans. Never spam with `.boom`.

---

## ⚠️ Disclaimer

This bot is for personal / educational use. You are responsible for how you use it. Do not spam, harass, or violate WhatsApp Terms of Service.

---

## 👨‍💻 Credits

*Created By:* https://github.com/your-username  
*Powered By:* Baileys + http://Node.js  
*Version:* 2.0 — Galaxy Edition

---

<div align="center">

### ⭐ If you like FACELESS X MD, star this repo!

*Power by Faceless 🔥*

