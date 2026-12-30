"use strict";
// FACELESS MD - SNAKE GAME
// .snake - Play in WhatsApp | .snake up/down/left/right - Move | .snakeweb - Get HTML Dashboard | .snakestop - Stop
// HTML DASHBOARD IS INSIDE THIS FILE

global.snakeGames = global.snakeGames || {};
const games = global.snakeGames;
const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Snake Game</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:20px}
  .header{text-align:center;margin:15px 0}
  .header h1{font-size:28px} .header p{color:#aaa;margin-top:5px}
  .score{display:flex;gap:15px;margin:10px 0}
  .score div{background:#1e1e1e;padding:12px 20px;border-radius:12px;text-align:center}
  .score b{font-size:22px;display:block}
  canvas{background:#1e1e1e;border-radius:14px;border:2px solid #333;margin:15px 0}
  #status{font-size:18px;margin:5px 0;min-height:26px}
  button{background:#00ff88;color:#000;border:none;padding:12px 24px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:16px;margin:5px}
  button.secondary{background:#333;color:#fff}
  .controls{display:grid;grid-template-columns:repeat(3,70px);gap:8px;margin:15px 0}
  .controls button{padding:15px 0;font-size:22px}
  .controls .empty{background:transparent}
  .speed{margin:10px 0}
  .speed button.active{background:#fff}
</style>
</head>
<body>
<div class="header"><h1>🐍 SNAKE GAME</h1><p>FACELESS MD - Play Snake</p></div>
<div class="score">
  <div>Score 🍎<b id="score">0</b></div>
  <div>High Score 🏆<b id="high">0</b></div>
  <div>Length 📏<b id="len">1</b></div>
</div>
<div id="status">Press Start or Arrow Keys</div>
<canvas id="game" width="360" height="360"></canvas>
<div class="speed">
  <button id="slowBtn" onclick="setSpeed(200)">Slow</button>
  <button id="normalBtn" class="active" onclick="setSpeed(120)">Normal</button>
  <button id="fastBtn" onclick="setSpeed(70)">Fast ⚡</button>
</div>
<div class="controls">
  <div></div><button onclick="changeDir('up')">⬆️</button><div></div>
  <button onclick="changeDir('left')">⬅️</button><button onclick="changeDir('down')">⬇️</button><button onclick="changeDir('right')">➡️</button>
</div>
<div><button onclick="startGame()">▶️ Start</button><button class="secondary" onclick="pauseGame()">⏸️ Pause</button><button class="secondary" onclick="resetGame()">🔄 Restart</button></div>
<script>
const canvas=document.getElementById("game"), ctx=canvas.getContext("2d");
const box=20, cols=18, rows=18;
let snake=[{x:9,y:9}], dir={x:0,y:0}, food={x:5,y:5}, score=0, high=localStorage.getItem("snakeHigh")||0, gameLoop=null, speed=120, playing=false;
document.getElementById("high").textContent=high;
function draw(){
  ctx.fillStyle="#1e1e1e"; ctx.fillRect(0,0,360,360);
  // Food
  ctx.font="18px Arial"; ctx.fillText("🍎", food.x*box, food.y*box+16);
  // Snake
  snake.forEach((s,i)=>{
    ctx.fillStyle = i===0 ? "#00ff88" : "#00cc6a";
    ctx.fillRect(s.x*box+1, s.y*box+1, box-2, box-2);
    if(i===0){ ctx.fillStyle="#000"; ctx.fillRect(s.x*box+6, s.y*box+6, 3, 3); ctx.fillRect(s.x*box+12, s.y*box+6, 3, 3); }
  });
  document.getElementById("score").textContent=score;
  document.getElementById("len").textContent=snake.length;
}
function spawnFood(){ food={x:Math.floor(Math.random()*cols), y:Math.floor(Math.random()*rows)}; if(snake.some(s=>s.x===food.x&&s.y===food.y)) spawnFood(); }
function changeDir(d){
  if(d==="up" && dir.y!==1) dir={x:0,y:-1};
  if(d==="down" && dir.y!==-1) dir={x:0,y:1};
  if(d==="left" && dir.x!==1) dir={x:-1,y:0};
  if(d==="right" && dir.x!==-1) dir={x:1,y:0};
  if(!playing) startGame();
}
function step(){
  if(dir.x===0 && dir.y===0) return;
  let head={x:snake[0].x+dir.x, y:snake[0].y+dir.y};
  if(head.x<0||head.y<0||head.x>=cols||head.y>=rows||snake.some(s=>s.x===head.x&&s.y===head.y)){
    document.getElementById("status").textContent="💀 GAME OVER! Score: "+score;
    clearInterval(gameLoop); playing=false;
    if(score>high){ high=score; localStorage.setItem("snakeHigh", high); document.getElementById("high").textContent=high; }
    return;
  }
  snake.unshift(head);
  if(head.x===food.x&&head.y===food.y){ score+=10; spawnFood(); }
  else snake.pop();
  draw();
}
function startGame(){ if(playing) return; if(dir.x===0&&dir.y===0) dir={x:1,y:0}; playing=true; document.getElementById("status").textContent="Playing... 🐍"; clearInterval(gameLoop); gameLoop=setInterval(step, speed); }
function pauseGame(){ clearInterval(gameLoop); playing=false; document.getElementById("status").textContent="⏸️ Paused"; }
function resetGame(){ snake=[{x:9,y:9}]; dir={x:0,y:0}; score=0; playing=false; clearInterval(gameLoop); spawnFood(); draw(); document.getElementById("status").textContent="Press Start or Arrow Keys"; }
function setSpeed(s){ speed=s; document.getElementById("slowBtn").classList.toggle("active", s===200); document.getElementById("normalBtn").classList.toggle("active", s===120); document.getElementById("fastBtn").classList.toggle("active", s===70); if(playing){ clearInterval(gameLoop); gameLoop=setInterval(step, speed); } }
document.addEventListener("keydown", e=>{ if(e.key==="ArrowUp") changeDir("up"); if(e.key==="ArrowDown") changeDir("down"); if(e.key==="ArrowLeft") changeDir("left"); if(e.key==="ArrowRight") changeDir("right"); });
draw();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

function renderBoard(g) {
  const size = 10;
  let out = `╭─〔 SNAKE 🐍 〕─⬢\n┊ Score: ${g.score} | Length: ${g.snake.length}\n┊\n`;
  for (let y = 0; y < size; y++) {
    let row = "┊ ";
    for (let x = 0; x < size; x++) {
      if (g.snake[0].x === x && g.snake[0].y === y) row += "🟢";
      else if (g.snake.some((s, i) => i > 0 && s.x === x && s.y === y)) row += "🟩";
      else if (g.food.x === x && g.food.y === y) row += "🍎";
      else row += "⬛";
    }
    out += row + "\n";
  }
  out += `┊\n┊ Move: .snake up / down / left / right\n┊ Dashboard: .snakeweb\n╰────────────────────⬢`;
  return out;
}
function spawnFood(g) {
  g.food = { x: Math.floor(Math.random() * 10), y: Math.floor(Math.random() * 10) };
  if (g.snake.some(s => s.x === g.food.x && s.y === g.food.y)) spawnFood(g);
}
function moveSnake(g, dir) {
  const dirs = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const d = dirs[dir]; if (!d) return "invalid";
  // Prevent reverse
  if (g.dir && g.dir.x === -d.x && g.dir.y === -d.y) return "reverse";
  g.dir = d;
  const head = { x: g.snake[0].x + d.x, y: g.snake[0].y + d.y };
  if (head.x < 0 || head.y < 0 || head.x >= 10 || head.y >= 10) return "dead";
  if (g.snake.some(s => s.x === head.x && s.y === head.y)) return "dead";
  g.snake.unshift(head);
  if (head.x === g.food.x && head.y === g.food.y) { g.score += 10; spawnFood(g); }
  else g.snake.pop();
  return "ok";
}

module.exports = {
  name: "snake",
  aliases: ["snake","snakegame","snakeweb"],
  desc: "Snake Game + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".snakeweb" || raw === ".snake dashboard" || raw === ".snake html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "snake.html",
        mimetype: "text/html",
        caption: `╭─〔 SNAKE DASHBOARD 🐍 〕─⬢\n┊ HTML Dashboard inside snake.js\n┊ Download and open in browser\n┊ Arrow Keys / Buttons to play\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".snakestop" || raw === ".snake stop") { delete games[chatId]; return reply("Snake stopped. .snake to play again"); }
    if (raw === ".snake") {
      games[chatId] = { snake: [{ x: 5, y: 5 }], food: { x: 2, y: 2 }, dir: null, score: 0 };
      spawnFood(games[chatId]);
      return sock.sendMessage(chatId, { image: { url: PFP }, caption: `${renderBoard(games[chatId])}\n\n🐍 SNAKE STARTED! Move with .snake right` }, { quoted: m });
    }
    if (raw.startsWith(".snake")) {
      const g = games[chatId];
      if (!g) return reply("No game. Type .snake to start");
      const dir = raw.replace(".snake","").trim();
      if (!["up","down","left","right"].includes(dir)) return reply("Use: .snake up / down / left / right");
      const res = moveSnake(g, dir);
      if (res === "reverse") return reply("Can't go backwards!");
      if (res === "dead") {
        const score = g.score; delete games[chatId];
        return sock.sendMessage(chatId, { image: { url: PFP }, caption: `╭─〔 GAME OVER 💀 〕─⬢\n┊ Score: ${score}\n┊ Length: ${g.snake.length}\n┊\n┊ .snake to play again | .snakeweb for Dashboard\n╰────────────────────⬢` }, { quoted: m });
      }
      return sock.sendMessage(chatId, { image: { url: PFP }, caption: renderBoard(g) }, { quoted: m });
    }
  }
};
