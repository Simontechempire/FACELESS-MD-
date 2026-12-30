"use strict";
// FACELESS MD - LUDO GAME
// .ludo - Play info | .ludoweb - Get HTML Dashboard | .ludo roll - Roll dice in WhatsApp | .ludostop - Stop
// HTML DASHBOARD IS INSIDE THIS FILE - LUDO VS ROBOT

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Ludo vs Robot</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:10px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .score{display:flex;gap:10px;margin:8px 0}
  .score div{background:#1e1e1e;padding:10px 16px;border-radius:12px;text-align:center} .score b{font-size:20px;display:block}
  #status{font-size:16px;margin:8px 0;min-height:24px;text-align:center}
  .board{width:360px;height:360px;background:#fff;border-radius:12px;position:relative;overflow:hidden;border:3px solid #333}
  .home{position:absolute;width:120px;height:120px;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;padding:18px}
  .home.red{background:#ff4757;top:0;left:0} .home.green{background:#2ed573;top:0;right:0}
  .home.yellow{background:#ffa502;bottom:0;left:0} .home.blue{background:#1e90ff;bottom:0;right:0}
  .token{width:28px;height:28px;border-radius:50%;background:#fff;border:3px solid #000;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer}
  .token.red-t{border-color:#ff4757} .token.green-t{border-color:#2ed573} .token.yellow-t{border-color:#ffa502} .token.blue-t{border-color:#1e90ff}
  .token.selected{outline:3px solid #00ff88}
  .center{position:absolute;top:120px;left:120px;width:120px;height:120px;background:#eee;display:flex;align-items:center;justify-content:center;font-size:40px}
  .dice{width:80px;height:80px;background:#fff;color:#000;border-radius:14px;font-size:48px;display:flex;align-items:center;justify-content:center;margin:12px 0;cursor:pointer;border:3px solid #333}
  button{background:#00ff88;color:#000;border:none;padding:12px 22px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:15px;margin:5px}
  button.secondary{background:#333;color:#fff}
  .players{display:flex;gap:8px;flex-wrap:wrap;justify-content:center;margin:8px 0}
  .players div{padding:8px 14px;border-radius:20px;font-size:14px;font-weight:bold}
  .p-red{background:#ff4757} .p-green{background:#2ed573;color:#000} .p-yellow{background:#ffa502;color:#000} .p-blue{background:#1e90ff}
  .active{outline:3px solid #fff}
  .log{background:#1e1e1e;border-radius:12px;padding:10px;width:100%;max-width:360px;max-height:100px;overflow:auto;font-size:13px;line-height:1.6;margin-top:8px}
</style>
</head>
<body>
<div class="header"><h1>🎲 LUDO</h1><p>FACELESS MD - Play vs Robot 🤖</p></div>
<div class="players">
  <div class="p-red active" id="p-red">🔴 You</div>
  <div class="p-green" id="p-green">🟢 Robot 1</div>
  <div class="p-yellow" id="p-yellow">🟡 Robot 2</div>
  <div class="p-blue" id="p-blue">🔵 Robot 3</div>
</div>
<div class="score"><div>You 🔴<b id="youScore">0</b></div><div>Wins 🏆<b id="wins">0</b></div><div>Turns 🎲<b id="turns">0</b></div></div>
<div id="status">Your turn! Tap Dice 🎲</div>
<div class="board">
  <div class="home red" id="home-red"></div>
  <div class="home green" id="home-green"></div>
  <div class="home yellow" id="home-yellow"></div>
  <div class="home blue" id="home-blue"></div>
  <div class="center">🏆</div>
  <div style="position:absolute;top:0;left:120px;width:120px;height:120px;background:#f9f9f9;display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);border:1px solid #ddd"></div>
  <div style="position:absolute;bottom:0;left:120px;width:120px;height:120px;background:#f9f9f9;display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);border:1px solid #ddd"></div>
  <div style="position:absolute;left:0;top:120px;width:120px;height:120px;background:#f9f9f9;display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);border:1px solid #ddd"></div>
  <div style="position:absolute;right:0;top:120px;width:120px;height:120px;background:#f9f9f9;display:grid;grid-template-columns:repeat(3,40px);grid-template-rows:repeat(3,40px);border:1px solid #ddd"></div>
</div>
<div class="dice" id="dice" onclick="rollDice()">🎲</div>
<div><button onclick="rollDice()">🎲 Roll Dice</button><button class="secondary" onclick="newGame()">🔄 New Game</button></div>
<div class="log" id="log">Game started... You are Red 🔴</div>
<script>
let players = [
  {name:"You", color:"red", emoji:"🔴", pos:[0,0,0,0], home:0, finished:0},
  {name:"Robot 1", color:"green", emoji:"🟢", pos:[0,0,0,0], home:0, finished:0},
  {name:"Robot 2", color:"yellow", emoji:"🟡", pos:[0,0,0,0], home:0, finished:0},
  {name:"Robot 3", color:"blue", emoji:"🔵", pos:[0,0,0,0], home:0, finished:0},
];
let current=0, diceValue=0, canMove=false, turns=0, gameOver=false, wins=0;
const diceEl=document.getElementById("dice"), statusEl=document.getElementById("status"), logEl=document.getElementById("log");
function log(t){ logEl.innerHTML = t + "<br>" + logEl.innerHTML; }
function render(){
  ["red","green","yellow","blue"].forEach((col,i)=>{
    let home=document.getElementById("home-"+col);
    home.innerHTML="";
    players[i].pos.forEach((p,ti)=>{
      let d=document.createElement("div");
      d.className="token "+col+"-t";
      d.textContent = p===0 ? "•" : p>=57 ? "🏆" : players[i].emoji;
      if(current===0 && p!==0 && canMove) d.onclick=()=>moveToken(ti);
      if(current===i) d.classList.add("selected");
      home.appendChild(d);
    });
  });
  ["red","green","yellow","blue"].forEach((col,i)=>{ document.getElementById("p-"+col).classList.toggle("active", current===i); });
  document.getElementById("turns").textContent=turns;
}
function rollDice(){
  if(gameOver) return;
  if(current!==0 && canMove) return;
  if(canMove) { log("Move a token first!"); return; }
  diceValue = Math.floor(Math.random()*6)+1;
  diceEl.textContent = ["","⚀","⚁","⚂","⚃","⚄","⚅"][diceValue];
  turns++;
  log(players[current].name+" rolled "+diceValue);
  let p=players[current];
  let movable = p.pos.map((pos,idx)=>({pos,idx})).filter(x=> x.pos>0 || diceValue===6);
  if(movable.length===0){ statusEl.textContent = players[current].name+" rolled "+diceValue+" - No move! Next player"; setTimeout(nextPlayer, 800); return; }
  canMove=true;
  if(current===0){ statusEl.textContent = "You rolled "+diceValue+"! Tap a token to move"; }
  else { statusEl.textContent = players[current].name+" rolled "+diceValue+" - Robot moving..."; setTimeout(()=>{ let choice = movable[Math.floor(Math.random()*movable.length)]; moveToken(choice.idx); }, 800); }
  render();
}
function moveToken(ti){
  if(!canMove) return;
  let p=players[current];
  if(p.pos[ti]===0){ if(diceValue!==6) return; p.pos[ti]=1; log(p.name+" entered board! 🎉"); }
  else { p.pos[ti]+=diceValue; if(p.pos[ti]>=57){ p.pos[ti]=57; p.finished++; log(p.name+" reached HOME! 🏆"); } else log(p.name+" moved to "+p.pos[ti]); }
  canMove=false;
  if(p.finished===4){ gameOver=true; statusEl.textContent = p.name==="You" ? "🏆 YOU WIN! 🎉" : "🤖 "+p.name+" WINS!"; if(p.name==="You"){ wins++; document.getElementById("wins").textContent=wins; document.getElementById("youScore").textContent = parseInt(document.getElementById("youScore").textContent)+1; } log("🏆 "+p.name+" WINS THE GAME!"); render(); return; }
  if(diceValue===6){ statusEl.textContent = p.name+" rolled 6 - Roll again!"; render(); if(current!==0) setTimeout(rollDice, 800); return; }
  nextPlayer();
}
function nextPlayer(){ current=(current+1)%4; canMove=false; render(); if(current===0){ statusEl.textContent="Your turn! Tap Dice 🎲"; } else { statusEl.textContent=players[current].name+"'s turn..."; setTimeout(rollDice, 800); } }
function newGame(){ players.forEach(p=>{ p.pos=[0,0,0,0]; p.finished=0; }); current=0; diceValue=0; canMove=false; turns=0; gameOver=false; diceEl.textContent="🎲"; statusEl.textContent="Your turn! Tap Dice 🎲"; logEl.innerHTML="New game started... You are Red 🔴"; render(); }
render();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

// --- ADDED: WhatsApp Dice Game ---
global.ludoGames = global.ludoGames || {};
const waGames = global.ludoGames;
const DICE_EMOJI = ["","⚀","⚁","⚂","⚃","⚄","⚅"];

module.exports = {
  name: "ludo",
  aliases: ["ludo","ludogame","ludoweb","ludodice"],
  desc: "Ludo vs Robot + HTML Dashboard + WhatsApp Dice",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    // .ludoweb - Send HTML
    if (raw === ".ludoweb" || raw === ".ludo dashboard" || raw === ".ludo html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "ludo.html",
        mimetype: "text/html",
        caption: `╭─〔 LUDO DASHBOARD 🎲 〕─⬢\n┊ HTML Dashboard inside ludo.js\n┊ Download and open in browser\n┊ Play vs 3 Robots - Red vs Green vs Yellow vs Blue\n╰────────────────────⬢`
      }, { quoted: m });
    }

    // ADDED: .ludo roll - WhatsApp dice game
    if (raw === ".ludo roll" || raw === ".ludodice" || raw === ".dice") {
      const you = Math.floor(Math.random()*6)+1;
      const robot = Math.floor(Math.random()*6)+1;
      const win = you > robot ? "🏆 YOU WIN!" : you < robot ? "🤖 ROBOT WINS!" : "🤝 DRAW!";
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 LUDO DICE 🎲 〕─⬢\n┊ You: ${DICE_EMOJI[you]} (${you})\n┊ Robot: ${DICE_EMOJI[robot]} (${robot})\n┊\n┊ ${win}\n┊\n┊ .ludo roll to roll again\n┊ .ludoweb for full Ludo board\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (raw === ".ludo" || raw === ".ludogame") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 LUDO 🎲 〕─⬢\n┊ You: 🔴 Red | Robots: 🟢🟡🔵\n┊\n┊ Commands:\n┊ .ludoweb - Full Ludo Dashboard (HTML)\n┊ .ludo roll - Dice battle in WhatsApp\n┊\n┊ Features: 4 Players, Dice, Tokens, Home, Win, Log\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
