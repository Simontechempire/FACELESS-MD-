
<div align="center">

# 🤖 FACELESS X MD

### 🔥 The New Advance WhatsApp Bot — Created By **FACELESS**

![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=for-the-badge&logo=node.js)
![Baileys](https://img.shields.io/badge/Baileys-6.7.18-25D366?style=for-the-badge&logo=whatsapp)
![Status](https://img.shields.io/badge/Status-ONLINE-brightgreen?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)
![Version](https://img.shields.io/badge/Version-2.1-purple?style=for-the-badge)

> ⚡ Pair in 30 seconds by TYPING your number. No coding needed.
> 🎬 Video Menu • 🎉 Auto Welcome / Goodbye • 🛡️ Anti-Link • 🔇 Mute System • 👑 40+ Owner Cmds
> ☁️ Works on Render • Heroku • Vercel • Railway • VPS

**[🚀 Pair Your Bot](#-pairing-by-typing) • [📋 Commands](#-commands) • [⚙️ Deploy](#️-deploy) • [💬 Support](#-support)**

</div>

---

## ✨ Why FACELESS X MD?

| Feature | Details |
| :--- | :--- |
| ⌨️ **Pairing by Typing** | Type number on website → Get 8-digit code → Pair in 30s |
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
| ☁️ **Heroku + Vercel Ready** | Procfile + vercel.json included, deploy in 1 click |

---

## ⌨️ Pairing by Typing

### Option 1 — Pairing Website (Easiest, Works on All Hosts)

1. Deploy to Render / Heroku / Vercel / Railway
2. Open your pairing link:
   - Render: `https://your-app.onrender.com`
   - Heroku: `https://your-app.herokuapp.com`
   - Vercel: `https://your-app.vercel.app`
3. **TYPE** your WhatsApp number with country code
   Example: `234807156915` — No `+`, no spaces
4. Tap **GET PAIRING CODE**
5. On your phone: **WhatsApp → Settings → Linked Devices → Link a Device → Link with phone number instead**
6. **TYPE** the 8-digit code — Done! ✅
7. You are now the **Owner**

> Code expires in 60s. If it expires, type number again and tap GET PAIRING CODE again.

### Option 2 — Pairing Code in Terminal

```bash
npm start
# Type your number when asked, copy code to WhatsApp
---

## ⚙️ Deploy

### 📦 Install Locally
git clone https://github.com/your-username/FACELESS-MD-.git
cd FACELESS-MD-
npm install
npm start
# Open http://localhost:3000 → Type number → Pair
### ☁️ Deploy to Render (Recommended for 24/7)
1. Fork this repo
2. Go to https://render.com → New Web Service
3. Connect your repo
4. Settings:
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Environment: `Node`
5. Deploy → Open your `.onrender.com` link → Type number → Pair

### 🟣 Deploy to Heroku
1. Install Heroku CLI + login: `heroku login`
2. Create app:
heroku create faceless-x-md
git push heroku main
3. Or: Go to https://dashboard.heroku.com → New App → Deploy from GitHub → Connect repo → Deploy Branch
4. Open app: `https://faceless-x-md.herokuapp.com`
5. Type number → GET PAIRING CODE → Pair
6. Check logs if error: `heroku logs --tail`

> Heroku needs `Procfile` file in repo:
> ```
> web: npm start
> ```

### ▲ Deploy to Vercel
1. Go to https://vercel.com → Add New → Project → Import your GitHub repo
2. Settings:
   - Framework Preset: `Other`
   - Build Command: `npm install`
   - Output Directory: Leave empty
3. Add file `vercel.json` in repo:
{
  "version": 2,
  "builds": [{ "src": "index.js", "use": "@vercel/node" }],
  "routes": [{ "src": "/(.*)", "dest": "/index.js" }]
}
4. Deploy → Open `https://your-app.vercel.app` → Type number → Pair

> ⚠️ Vercel sleeps after inactivity. Use Vercel for pairing page / demo. Use Render / Heroku / VPS for 24/7 bot.

### 🐳 Deploy to Railway / VPS
npm install
npm start
# Open http://your-ip:3000 → Type number → Pair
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
.download <link> - Download video without API (yt-dlp)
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
> _Total: 200+ Commands_

---

## 🎉 Auto Welcome / Goodbye

No setup needed. _Always ON._

- ✅ Sends video automatically when someone _joins_
- ✅ Sends video automatically when someone _leaves_
- ✅ Works in _every group_ — bot admin or not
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
├── pair.html          # V2 Galaxy pairing page + video BG + Typing
├── config.js
├── index.js
├── package.json
├── Procfile           # For Heroku
├── vercel.json        # For Vercel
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

_Q: Bot not responding?_
A: Check prefix is `.`, check you paired as owner, check logs for errors.

_Q: Welcome not sending?_
A: Make sure `group-participants.update` listener is in `sessionManager.js` and bot is in the group.

_Q: Code expired?_
A: Codes expire in 60s. Type number again and tap GET PAIRING CODE again.

_Q: Heroku error H10 / App crashed?_
A: Check `Procfile` is `web: npm start` and `package.json` has `"start": "node index.js"` and PORT is `process.env.PORT`.

_Q: Vercel bot goes offline?_
A: Normal. Vercel sleeps. Use Render/Heroku for 24/7.

_Q: Can I use my main number?_
A: Use a second number for bot to avoid bans. Never spam.

---

## ⚠️ Disclaimer

This bot is for personal / educational use. You are responsible for how you use it. Do not spam, harass, or violate WhatsApp Terms of Service.

---

## 👨‍💻 Credits

_Created By:_ https://github.com/your-username
_Powered By:_ Baileys + http://Node.js
_Version:_ 2.1 — Galaxy + Pairing Typing + Heroku + Vercel Edition

---

<div align="center">

### ⭐ If you like FACELESS X MD, star this repo!

_Power by Faceless 🔥_

