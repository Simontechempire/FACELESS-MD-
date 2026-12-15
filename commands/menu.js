module.exports = {
  name: "menu",
  aliases: ["help", "commands", "all", "list"],
  desc: "Show all 300 commands",
  category: "Main",
  ownerOnly: false,
  execute: async ({ reply, sender }) => {
    const name = sender?.split("@")[0] || "User";
    return reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🤖 *MAIN MENU - 300 CMDS*
┃ ✧ *FACELESS X MD*
┃ 👋 Hi @${name}
┗━━━━━━━━━━━━━━━━━❍
┃
┃ *📋 MAIN - 10*
┃ ├╼⟡ .menu - This menu
┃ ├╼⟡ .ping - Check speed
┃ ├╼⟡ .alive - Bot alive
┃ ├╼⟡ .owner - Owner info
┃ ├╼⟡ .speed - Speed test
┃ ├╼⟡ .uptime - Online time
┃ ├╼⟡ .runtime - Runtime
┃ ├╼⟡ .info - Bot info
┃ ├╼⟡ .support - Support
┃ └╼⟡ .donate - Donate
┃
┃ *🛡️ ANTI - 50*
┃ ├╼⟡ .anti list - All 50
┃ ├╼⟡ .anti on antilink
┃ ├╼⟡ .anti on antibot global
┃ ├╼⟡ .anti on antibadword
┃ ├╼⟡ .anti on antifake
┃ ├╼⟡ .anti on antiporn
┃ ├╼⟡ .anti on antispam
┃ ├╼⟡ .anti on antiviewonce
┃ ├╼⟡ .anti on antidelete
┃ ├╼⟡ .anti on antitag
┃ ├╼⟡ .anti on antihidetag
┃ ├╼⟡ .anti on antiflood
┃ ├╼⟡ .anti on antisticker
┃ ├╼⟡ .anti on antivideo
┃ ├╼⟡ .anti on antiaudio
┃ ├╼⟡ .anti on antiimage
┃ ├╼⟡ .anti on antidocument
┃ ├╼⟡ .anti on antilocation
┃ ├╼⟡ .anti on anticontact
┃ ├╼⟡ .anti on antipoll
┃ ├╼⟡ .anti on antireaction
┃ ├╼⟡ .anti on antiedit
┃ ├╼⟡ .anti on antijoin
┃ ├╼⟡ .anti on antileave
┃ ├╼⟡ .anti on antidemote
┃ ├╼⟡ .anti on antipromote
┃ ├╼⟡ .anti on antikick
┃ ├╼⟡ .anti on antighost
┃ ├╼⟡ .anti on antiinactive
┃ ├╼⟡ .anti on antiinbox
┃ ├╼⟡ .anti on antitraffic
┃ ├╼⟡ .anti on antiscam
┃ ├╼⟡ .anti on antiphishing
┃ ├╼⟡ .anti on antivirus
┃ ├╼⟡ .anti on antimalware
┃ ├╼⟡ .anti on antiadult
┃ ├╼⟡ .anti on antibegging
┃ ├╼⟡ .anti on antiad
┃ ├╼⟡ .anti on antipromo
┃ ├╼⟡ .anti on antivoice
┃ ├╼⟡ .anti on antistatus
┃ ├╼⟡ .anti on antibroadcast
┃ ├╼⟡ .anti on antichannel
┃ ├╼⟡ .anti on antigroup
┃ ├╼⟡ .anti on antipm
┃ ├╼⟡ .anti on antinude
┃ ├╼⟡ .anti on antiword
┃ └╼⟡ .anti status - Check status
┃
┃ *⬇️ DOWNLOAD - 30*
┃ ├╼⟡ .dl image <link>
┃ ├╼⟡ .dl video <link>
┃ ├╼⟡ .dl audio <link>
┃ ├╼⟡ .dl sticker <link>
┃ ├╼⟡ .dl tiktok <link>
┃ ├╼⟡ .dl instagram <link>
┃ ├╼⟡ .dl facebook <link>
┃ ├╼⟡ .dl youtube <link>
┃ ├╼⟡ .dl song <name>
┃ ├╼⟡ .dl meme
┃ ├╼⟡ .dl cat
┃ ├╼⟡ .dl dog
┃ ├╼⟡ .dl wallpaper <name>
┃ ├╼⟡ .dl waifu
┃ ├╼⟡ .dl neko
┃ ├╼⟡ .dl anime <name>
┃ ├╼⟡ .dl quote
┃ ├╼⟡ .dl qr <text>
┃ ├╼⟡ .dl screenshot <link>
┃ ├╼⟡ .dl pdf <link>
┃ ├╼⟡ .dl gif <name>
┃ ├╼⟡ .dl mp3 <name>
┃ ├╼⟡ .dl mp4 <name>
┃ ├╼⟡ .dl apk <name>
┃ ├╼⟡ .dl movie <name>
┃ ├╼⟡ .dl book <name>
┃ ├╼⟡ .dl font <name>
┃ ├╼⟡ .dl icon <name>
┃ ├╼⟡ .dl wallpaper2 <name>
┃ └╼⟡ .dl profile <link>
┃
┃ *🎬 VIDEO - 30*
┃ ├╼⟡ .video funny
┃ ├╼⟡ .video cat
┃ ├╼⟡ .video dog
┃ ├╼⟡ .video anime
┃ ├╼⟡ .video nature
┃ ├╼⟡ .video space
┃ ├╼⟡ .video ocean
┃ ├╼⟡ .video city
┃ ├╼⟡ .video football
┃ ├╼⟡ .video dance
┃ ├╼⟡ .video music
┃ ├╼⟡ .video motivation
┃ ├╼⟡ .video love
┃ ├╼⟡ .video sad
┃ ├╼⟡ .video happy
┃ ├╼⟡ .video car
┃ ├╼⟡ .video bike
┃ ├╼⟡ .video food
┃ ├╼⟡ .video gaming
┃ ├╼⟡ .video tech
┃ ├╼⟡ .video science
┃ ├╼⟡ .video animal
┃ ├╼⟡ .video baby
┃ ├╼⟡ .video wedding
┃ ├╼⟡ .video travel
┃ ├╼⟡ .video workout
┃ ├╼⟡ .video cooking
┃ ├╼⟡ .video magic
┃ ├╼⟡ .video search <name>
┃ └╼⟡ .video random
┃
┃ *🎵 AUDIO STICKER - 30*
┃ ├╼⟡ Reply to video with .audiosticker
┃ ├╼⟡ .audiosticker add
┃ ├╼⟡ .audiosticker sticker
┃ ├╼⟡ .audiosticker audio
┃ ├╼⟡ .audiosticker video
┃ ├╼⟡ .audiosticker extract
┃ ├╼⟡ .audiosticker voice
┃ ├╼⟡ .audiosticker hug
┃ ├╼⟡ .audiosticker pat
┃ ├╼⟡ .audiosticker slap
┃ ├╼⟡ .audiosticker dance
┃ ├╼⟡ .audiosticker love
┃ ├╼⟡ .audiosticker happy
┃ ├╼⟡ .audiosticker sad
┃ ├╼⟡ .audiosticker laugh
┃ ├╼⟡ .audiosticker cry
┃ ├╼⟡ .audiosticker hello
┃ ├╼⟡ .audiosticker bye
┃ ├╼⟡ .audiosticker birthday
┃ ├╼⟡ .audiosticker thankyou
┃ ├╼⟡ .audiosticker sorry
┃ ├╼⟡ .audiosticker funny
┃ ├╼⟡ .audiosticker cat
┃ ├╼⟡ .audiosticker dog
┃ ├╼⟡ .audiosticker anime
┃ ├╼⟡ .audiosticker meme
┃ ├╼⟡ .audiosticker fire
┃ ├╼⟡ .audiosticker cool
┃ ├╼⟡ .audiosticker random
┃ └╼⟡ .audiosticker tts <text>
┃
┃ *🎉 FUN - 30*
┃ ├╼⟡ .fun joke
┃ ├╼⟡ .fun meme
┃ ├╼⟡ .fun fact
┃ ├╼⟡ .fun quote
┃ ├╼⟡ .fun roast @user
┃ ├╼⟡ .fun compliment @user
┃ ├╼⟡ .fun ship @user
┃ ├╼⟡ .fun gay @user
┃ ├╼⟡ .fun smart @user
┃ ├╼⟡ .fun dumb @user
┃ ├╼⟡ .fun love @user
┃ ├╼⟡ .fun coin
┃ ├╼⟡ .fun dice
┃ ├╼⟡ .fun 8ball <q>
┃ ├╼⟡ .fun pick A | B
┃ ├╼⟡ .fun rate <thing>
┃ ├╼⟡ .fun how <thing>
┃ ├╼⟡ .fun truth
┃ ├╼⟡ .fun dare
┃ ├╼⟡ .fun would
┃ ├╼⟡ .fun never
┃ ├╼⟡ .fun riddle
┃ ├╼⟡ .fun trivia
┃ ├╼⟡ .fun guess 5
┃ ├╼⟡ .fun rock / paper / scissors
┃ ├╼⟡ .fun kiss @user
┃ ├╼⟡ .fun hug @user
┃ ├╼⟡ .fun slap @user
┃ ├╼⟡ .fun dance @user
┃ └╼⟡ .fun fortune
┃
┃ *👥 GROUP - 30*
┃ ├╼⟡ .group kick @user
┃ ├╼⟡ .group add 234...
┃ ├╼⟡ .group promote @user
┃ ├╼⟡ .group demote @user
┃ ├╼⟡ .group tagall
┃ ├╼⟡ .group hidetag <text>
┃ ├╼⟡ .group open
┃ ├╼⟡ .group close
┃ ├╼⟡ .group lock
┃ ├╼⟡ .group unlock
┃ ├╼⟡ .group link
┃ ├╼⟡ .group revoke
┃ ├╼⟡ .group setname <name>
┃ ├╼⟡ .group setdesc <text>
┃ ├╼⟡ .group setpp
┃ ├╼⟡ .group invite
┃ ├╼⟡ .group leave
┃ ├╼⟡ .group info
┃ ├╼⟡ .group members
┃ ├╼⟡ .group admins
┃ ├╼⟡ .group list
┃ ├╼⟡ .group mute
┃ ├╼⟡ .group unmute
┃ ├╼⟡ .group warn @user
┃ ├╼⟡ .group unwarn @user
┃ ├╼⟡ .group warnings
┃ ├╼⟡ .group antilink on
┃ ├╼⟡ .group welcome on
┃ ├╼⟡ .group goodbye on
┃ └╼⟡ .group poll <q>
┃
┃ *👑 OWNER - 30*
┃ ├╼⟡ .owner restart
┃ ├╼⟡ .owner shutdown
┃ ├╼⟡ .owner ping
┃ ├╼⟡ .owner uptime
┃ ├╼⟡ .owner mode public
┃ ├╼⟡ .owner broadcast <text>
┃ ├╼⟡ .owner bgroup <text>
┃ ├╼⟡ .owner bstatus <text>
┃ ├╼⟡ .owner setpp
┃ ├╼⟡ .owner block @user
┃ ├╼⟡ .owner unblock @user
┃ ├╼⟡ .owner ban @user
┃ ├╼⟡ .owner unban @user
┃ ├╼⟡ .owner banlist
┃ ├╼⟡ .owner join <link>
┃ ├╼⟡ .owner leave
┃ ├╼⟡ .owner allgroups
┃ ├╼⟡ .owner grouplist
┃ ├╼⟡ .owner del
┃ ├╼⟡ .owner setprefix !
┃ ├╼⟡ .owner setname <name>
┃ ├╼⟡ .owner setbio <text>
┃ ├╼⟡ .owner autoread on
┃ ├╼⟡ .owner autostatus on
┃ ├╼⟡ .owner eval <code>
┃ ├╼⟡ .owner exec <cmd>
┃ ├╼⟡ .owner getsession
┃ ├╼⟡ .owner pair 234...
┃ ├╼⟡ .owner clearsession
┃ └╼⟡ .owner status
┃
┃ *🛠️ TOOLS - 30*
┃ ├╼⟡ .tools qr <text>
┃ ├╼⟡ .tools qrcode <text>
┃ ├╼⟡ .tools screenshot <link>
┃ ├╼⟡ .tools shorten <link>
┃ ├╼⟡ .tools translate <text>
┃ ├╼⟡ .tools weather <city>
┃ ├╼⟡ .tools calc 2+2
┃ ├╼⟡ .tools currency 100 USD to NGN
┃ ├╼⟡ .tools time
┃ ├╼⟡ .tools date
┃ ├╼⟡ .tools bible <verse>
┃ ├╼⟡ .tools quran <verse>
┃ ├╼⟡ .tools dictionary <word>
┃ ├╼⟡ .tools wikipedia <word>
┃ ├╼⟡ .tools google <word>
┃ ├╼⟡ .tools lyrics <song>
┃ ├╼⟡ .tools movie <name>
┃ ├╼⟡ .tools book <name>
┃ ├╼⟡ .tools ip <ip>
┃ ├╼⟡ .tools whois <domain>
┃ ├╼⟡ .tools port <host>
┃ ├╼⟡ .tools password
┃ ├╼⟡ .tools random
┃ ├╼⟡ .tools uuid
┃ ├╼⟡ .tools base64 <text>
┃ ├╼⟡ .tools binary <text>
┃ ├╼⟡ .tools color <hex>
┃ ├╼⟡ .tools emoji <name>
┃ ├╼⟡ .tools sticker
┃ └╼⟡ .tools toimg
┃
┃ *🤖 AI - 30*
┃ ├╼⟡ .ai ai <q>
┃ ├╼⟡ .ai gpt <q>
┃ ├╼⟡ .ai chat <q>
┃ ├╼⟡ .ai ask <q>
┃ ├╼⟡ .ai imagine <prompt>
┃ ├╼⟡ .ai image <prompt>
┃ ├╼⟡ .ai story <topic>
┃ ├╼⟡ .ai poem <topic>
┃ ├╼⟡ .ai essay <topic>
┃ ├╼⟡ .ai code <task>
┃ ├╼⟡ .ai debug <code>
┃ ├╼⟡ .ai explain <topic>
┃ ├╼⟡ .ai summarize <text>
┃ ├╼⟡ .ai translate2 <text>
┃ ├╼⟡ .ai caption <topic>
┃ ├╼⟡ .ai roast2 @user
┃ ├╼⟡ .ai pickup
┃ ├╼⟡ .ai advice <topic>
┃ ├╼⟡ .ai idea <topic>
┃ ├╼⟡ .ai name <topic>
┃ ├╼⟡ .ai business <idea>
┃ ├╼⟡ .ai cv <name>
┃ ├╼⟡ .ai letter <topic>
┃ ├╼⟡ .ai email <topic>
┃ ├╼⟡ .ai song2 <topic>
┃ ├╼⟡ .ai rap <topic>
┃ ├╼⟡ .ai joke2
┃ ├╼⟡ .ai quiz <topic>
┃ ├╼⟡ .ai test <topic>
┃ └╼⟡ .ai tutor <topic>
┗━━━━━━━━━━━━━━━━━❍
┃ ⚠️ Type .<category> list for full list
┃ ✅ TOTAL = 300 CMDS
┗━━━━━━━━━━━━━━━━━❍`);
    
┏━━━━━━━━━━━━━━━━━❍
┃ `Power by Faceless`
┗━━━━━━━━━━━━━━━━━❍

};
