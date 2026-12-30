"use strict";
// FACELESS MD - GAME MENU DASHBOARD
// .gamemenu - Get Game Menu Dashboard HTML | .menu game - Same
// HTML DASHBOARD INSIDE THIS FILE - EXACTLY LIKE PICTURE

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD - EXACTLY LIKE PICTURE ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Game Menu</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#000;color:#fff;min-height:100vh;padding:0 14px 90px}
  .top{position:sticky;top:0;background:#000;z-index:10;padding:14px 0 8px}
  .head{display:flex;align-items:center;justify-content:space-between}
  .logo{display:flex;align-items:center;gap:10px}
  .logo img{width:52px;height:52px;border-radius:50%;border:2px solid #00ff88}
  .logo h1{font-size:26px;letter-spacing:1px} .logo h1 span{color:#00ff88}
  .logo p{font-size:11px;letter-spacing:4px;color:#aaa}
  .icons{display:flex;gap:8px} .icons div{width:40px;height:40px;background:#111;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;position:relative}
  .dot{position:absolute;top:8px;right:8px;width:8px;height:8px;background:#00ff88;border-radius:50%}
  .banner{margin:14px 0;background:linear-gradient(135deg,#0a2a12,#000);border:1px solid #1e4d2a;border-radius:16px;padding:18px;position:relative;overflow:hidden}
  .banner small{background:#0f3d1e;color:#00ff88;padding:5px 10px;border-radius:20px;font-size:11px;font-weight:bold}
  .banner h2{font-size:26px;margin:12px 0 6px} .banner h2 span{color:#00ff88}
  .banner p{font-size:13px;color:#aaa;line-height:1.4}
  .banner .btn{margin-top:14px;background:#00ff88;color:#000;border:none;padding:10px 16px;border-radius:10px;font-weight:bold;display:inline-flex;align-items:center;gap:6px}
  .banner .ver{margin-left:10px;color:#777;font-size:13px}
  .banner .wa{position:absolute;right:16px;top:30px;font-size:70px}
  .stats{display:flex;gap:10px;margin:12px 0}
  .stat{flex:1;background:#0f0f0f;border:1px solid #222;border-radius:12px;padding:12px;display:flex;gap:8px;align-items:center}
  .stat b{font-size:16px;display:block} .stat span{font-size:11px;color:#aaa}
  .search{display:flex;gap:10px;margin:12px 0}
  .search input{flex:1;background:#111;border:none;border-radius:12px;padding:13px 14px;color:#fff;font-size:14px;outline:none}
  .search button{background:#00ff88;border:none;width:48px;border-radius:12px;font-size:20px}
  .title{display:flex;justify-content:space-between;align-items:center;margin:14px 0 10px}
  .title h3{font-size:20px} .title a{color:#00ff88;text-decoration:none;font-size:14px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  .card{border-radius:16px;padding:14px;min-height:140px;position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;border:1px solid rgba(255,255,255,0.15)}
  .card .tag{position:absolute;top:10px;right:10px;background:rgba(0,0,0,0.5);padding:4px 8px;border-radius:20px;font-size:11px}
  .card h4{font-size:19px} .card p{font-size:12px;color:#ddd;margin:4px 0 10px}
  .card .play{background:rgba(0,0,0,0.6);color:#00ff88;border:none;padding:6px 10px;border-radius:20px;font-weight:bold;font-size:13px;width:fit-content}
  .card .emoji{position:absolute;right:8px;top:28px;font-size:52px}
  .c-ttt{background:linear-gradient(135deg,#2b1055,#7597de)}
  .c-snake{background:linear-gradient(135deg,#0a3d1e,#1e7a3a)}
  .c-chess{background:linear-gradient(135deg,#1a2a3a,#4a6a8a)}
  .c-ludo{background:linear-gradient(135deg,#a83232,#e8b64c)}
  .c-checkers{background:linear-gradient(135deg,#5a2a0a,#c46a2a)}
  .c-piano{background:linear-gradient(135deg,#3a1055,#c46ae8)}
  .c-guitar{background:linear-gradient(135deg,#5a2a0a,#d98a2a)}
  .c-drum{background:linear-gradient(135deg,#5a0a0a,#c42a2a)}
  .c-flute{background:linear-gradient(135deg,#0a5a5a,#2ac4a0)}
  .c-quiz{background:linear-gradient(135deg,#2a1055,#6a2ac4)}
  .bottom{position:fixed;bottom:10px;left:10px;right:10px;background:#111;border-radius:24px;display:flex;justify-content:space-between;padding:8px 14px;border:1px solid #222}
  .bottom div{text-align:center;font-size:11px;color:#888;padding:6px 10px} .bottom div.active{color:#00ff88;background:#0f2a1a;border-radius:16px} .bottom div b{font-size:20px;display:block}
  .bottom .qr{background:#00ff88;color:#000;border-radius:16px;padding:10px 14px;font-size:22px}
</style>
</head>
<body>
<div class="top">
  <div class="head">
    <div class="logo"><img src="https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png"><div><h1>FACELESS <span>MD</span></h1><p>WHATSAPP BOT ✅</p></div></div>
    <div class="icons"><div>🔔<span class="dot"></span></div><div>•••</div></div>
  </div>
</div>

<div class="banner">
  <small>● BOT ONLINE</small>
  <h2>Welcome back, <span>Player</span></h2>
  <p>Play, challenge & have fun with FACELESS MD.</p>
  <button class="btn">💬 Connected ›</button><span class="ver">v4.2.0</span>
  <div class="wa">💬</div>
</div>

<div class="stats">
  <div class="stat"><span>👥</span><div><b>12.4K</b><span>Players</span></div></div>
  <div class="stat"><span>🏆</span><div><b>10 Games</b><span>Available</span></div></div>
  <div class="stat"><span>⚡</span><div><b>24/7</b><span>Online</span></div></div>
</div>

<div class="search"><input id="search" placeholder="🔍 Search games..." oninput="filterGames()"><button>⚙️</button></div>

<div class="title"><h3>Game Menu ▦</h3><a href="#" onclick="return false">View All ›</a></div>

<div class="grid" id="grid">
  <div class="card c-ttt" data-name="tic tac toe"><span class="tag">👥 1v1</span><div class="emoji">❌⭕</div><h4>Tic-Tac-Toe</h4><p>Classic 1v1 battle</p><button class="play" onclick="openGame('tictactoe')">▶ Play ›</button></div>
  <div class="card c-snake" data-name="snake"><span class="tag">👥 Arcade</span><div class="emoji">🐍</div><h4>Snake</h4><p>Eat • Grow • Survive</p><button class="play" onclick="openGame('snake')">▶ Play ›</button></div>
  <div class="card c-chess" data-name="chess"><span class="tag">👥 2P</span><div class="emoji">♟️</div><h4>Chess</h4><p>Master the board</p><button class="play" onclick="openGame('chess')">▶ Play ›</button></div>
  <div class="card c-ludo" data-name="ludo"><span class="tag">👥 2-4P</span><div class="emoji">🎲</div><h4>Ludo</h4><p>Roll & race to win</p><button class="play" onclick="openGame('ludo')">▶ Play ›</button></div>
  <div class="card c-checkers" data-name="checkers"><span class="tag">👥 1v1</span><div class="emoji">⚫🔴</div><h4>Checkers</h4><p>Outsmart your rival</p><button class="play" onclick="openGame('checkers')">▶ Play ›</button></div>
  <div class="card c-piano" data-name="piano"><span class="tag">👥 Music</span><div class="emoji">🎹</div><h4>Piano</h4><p>Play beautiful tunes</p><button class="play" onclick="openGame('piano')">▶ Play ›</button></div>
  <div class="card c-guitar" data-name="guitar"><span class="tag">👥 Music</span><div class="emoji">🎸</div><h4>Guitar</h4><p>Strum your chords</p><button class="play" onclick="openGame('guitar')">▶ Play ›</button></div>
  <div class="card c-drum" data-name="drum"><span class="tag">👥 Music</span><div class="emoji">🥁</div><h4>Drum</h4><p>Feel the beat</p><button class="play" onclick="openGame('drum')">▶ Play ›</button></div>
  <div class="card c-flute" data-name="flute"><span class="tag">👥 Music</span><div class="emoji">🎶</div><h4>Flute</h4><p>Melody in the air</p><button class="play" onclick="openGame('flute')">▶ Play ›</button></div>
  <div class="card c-quiz" data-name="quiz trivia"><span class="tag">👥 Trivia</span><div class="emoji">❓</div><h4>Quiz</h4><p>Test your knowledge</p><button class="play" onclick="openGame('quiz')">▶ Play ›</button></div>
</div>

<div class="bottom">
  <div class="active"><b>🏠</b>Home</div>
  <div><b>🎮</b>Games</div>
  <div><b>🏆</b>Leaderboard</div>
  <div><b>👤</b>Profile</div>
  <div class="qr">▦</div>
</div>

<script>
function filterGames(){
  let q=document.getElementById("search").value.toLowerCase();
  document.querySelectorAll(".card").forEach(c=>{
    c.style.display = c.dataset.name.includes(q) ? "flex" : "none";
  });
}
function openGame(name){
  alert("Open in WhatsApp Bot:\\n."+name+"\\n\\nGo to WhatsApp and type ."+name);
}
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "gamemenu",
  aliases: ["gamemenu","gamemenuweb","gamemenuhtml","gamemenuhtml","menu game","games"],
  desc: "Game Menu Dashboard HTML - Exactly Like Picture",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    // .gamemenu - Send HTML Dashboard
    if (raw === ".gamemenu" || raw === ".gamemenuweb" || raw === ".games" || raw === ".menu game") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "gamemenu.html",
        mimetype: "text/html",
        caption: `╭─〔 GAME MENU 🎮 〕─⬢\n┊ Dashboard HTML - Exactly Like Picture\n┊ Download gamemenu.html → Open in browser\n┊\n┊ Games: Tic-Tac-Toe, Snake, Chess, Ludo, Checkers, Piano, Guitar, Drum, Flute, Quiz\n╰────────────────────⬢`
      }, { quoted: m });
    }

    // .gamemenu text - WhatsApp text version
    if (raw === ".gamemenu text") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 🎮 GAME MENU 〕─⬢\n┊ FACELESS MD - WHATSAPP BOT ✅\n┊ BOT ONLINE - Welcome back, Player\n┊\n┊ 1. Tic-Tac-Toe - .ttt\n┊ 2. Snake - .snake\n┊ 3. Chess - .chessweb\n┊ 4. Ludo - .ludoweb\n┊ 5. Checkers - .checkersweb\n┊ 6. Piano - .pianoweb\n┊ 7. Guitar - .guitarweb\n┊ 8. Drum - .drumweb\n┊ 9. Flute - .fluteweb\n┊ 10. Quiz - .quiz\n┊\n┊ .gamemenu for Dashboard HTML\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
