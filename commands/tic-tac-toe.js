"use strict";
// FACELESS MD - TIC TAC TOE - PLAY WITH ROBOT
// .ttt - Play in WhatsApp | .ttt <1-9> - Move | .tttweb - Get HTML Dashboard | .tttstop - Stop
// HTML DASHBOARD IS INSIDE THIS FILE - NO SEPARATE HTML FILE NEEDED

global.tttGames = global.tttGames || {};
const games = global.tttGames;
const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Tic Tac Toe vs Robot</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:20px}
  .header{text-align:center;margin:20px 0}
  .header h1{font-size:28px} .header p{color:#aaa;margin-top:5px}
  .score{display:flex;gap:15px;margin:15px 0}
  .score div{background:#1e1e1e;padding:12px 20px;border-radius:12px;text-align:center}
  .score b{font-size:22px;display:block}
  .board{display:grid;grid-template-columns:repeat(3,100px);gap:10px;margin:20px 0}
  .cell{width:100px;height:100px;background:#1e1e1e;border-radius:14px;font-size:48px;display:flex;align-items:center;justify-content:center;cursor:pointer;border:2px solid #333}
  .cell:hover{border-color:#00ff88}
  .cell.winner{background:#00ff88;color:#000}
  #status{font-size:18px;margin:10px 0;min-height:26px}
  button{background:#00ff88;color:#000;border:none;padding:12px 24px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:16px;margin:5px}
  button.secondary{background:#333;color:#fff}
  .mode{margin:10px 0}
  .mode button.active{background:#fff}
</style>
</head>
<body>
<div class="header">
  <h1>🎮 TIC-TAC-TOE</h1>
  <p>FACELESS MD - Play With Robot 🤖</p>
</div>
<div class="mode">
  <button id="easyBtn" onclick="setMode('easy')">Easy</button>
  <button id="hardBtn" class="active" onclick="setMode('hard')">Hard 🤖</button>
</div>
<div class="score">
  <div>You ❌<b id="youScore">0</b></div>
  <div>Draw 🤝<b id="drawScore">0</b></div>
  <div>Robot ⭕<b id="robotScore">0</b></div>
</div>
<div id="status">Your turn! You are ❌</div>
<div class="board" id="board"></div>
<div>
  <button onclick="resetGame()">🔄 New Game</button>
  <button class="secondary" onclick="resetScore()">Reset Score</button>
</div>
<script>
let board = Array(9).fill("");
let gameOver = false;
let mode = "hard";
let scores = { you: 0, draw: 0, robot: 0 };
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
function setMode(m){ mode=m; document.getElementById("easyBtn").classList.toggle("active", m==="easy"); document.getElementById("hardBtn").classList.toggle("active", m==="hard"); resetGame(); }
function render(){
  boardEl.innerHTML = "";
  board.forEach((v,i)=>{
    const d = document.createElement("div");
    d.className = "cell";
    d.textContent = v === "X" ? "❌" : v === "O" ? "⭕" : "";
    d.onclick = ()=> playerMove(i);
    boardEl.appendChild(d);
  });
}
function checkWin(b,p){ const w=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]; return w.find(x=>x.every(i=>b[i]===p)); }
function isDraw(b){ return b.every(c=>c!==""); }
function highlight(win){ if(!win) return; win.forEach(i=> boardEl.children[i].classList.add("winner")); }
function playerMove(i){
  if(gameOver || board[i]!=="") return;
  board[i]="X";
  let win = checkWin(board,"X");
  if(win){ highlight(win); statusEl.textContent="🏆 YOU WIN! 🎉"; scores.you++; updateScore(); gameOver=true; return; }
  if(isDraw(board)){ statusEl.textContent="🤝 DRAW!"; scores.draw++; updateScore(); gameOver=true; return; }
  statusEl.textContent="🤖 Robot thinking...";
  setTimeout(robotMove, 400);
}
function robotMove(){
  let move;
  if(mode==="hard"){ move = bestMove(); }
  else { let empty = board.map((v,i)=>v===""?i:-1).filter(i=>i!==-1); move = empty[Math.floor(Math.random()*empty.length)]; }
  board[move]="O";
  render();
  let win = checkWin(board,"O");
  if(win){ highlight(win); statusEl.textContent="🤖 ROBOT WINS! Try again"; scores.robot++; updateScore(); gameOver=true; return; }
  if(isDraw(board)){ statusEl.textContent="🤝 DRAW!"; scores.draw++; updateScore(); gameOver=true; return; }
  statusEl.textContent="Your turn! You are ❌";
}
function bestMove(){
  let bestScore=-Infinity, best=null;
  for(let i=0;i<9;i++){ if(board[i]===""){ board[i]="O"; let s=minimax(board,false); board[i]=""; if(s>bestScore){bestScore=s; best=i;} } }
  return best;
}
function minimax(b,isMax){
  let winO=checkWin(b,"O"), winX=checkWin(b,"X");
  if(winO) return 1; if(winX) return -1; if(isDraw(b)) return 0;
  if(isMax){ let best=-Infinity; for(let i=0;i<9;i++){ if(b[i]===""){ b[i]="O"; best=Math.max(best,minimax(b,false)); b[i]=""; } } return best; }
  else { let best=Infinity; for(let i=0;i<9;i++){ if(b[i]===""){ b[i]="X"; best=Math.min(best,minimax(b,true)); b[i]=""; } } return best; }
}
function updateScore(){ document.getElementById("youScore").textContent=scores.you; document.getElementById("drawScore").textContent=scores.draw; document.getElementById("robotScore").textContent=scores.robot; }
function resetGame(){ board=Array(9).fill(""); gameOver=false; statusEl.textContent="Your turn! You are ❌"; render(); }
function resetScore(){ scores={you:0,draw:0,robot:0}; updateScore(); resetGame(); }
render();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

// --- WhatsApp Game Logic ---
function render(b) {
  const e = (v) => v === "X" ? "❌" : v === "O" ? "⭕" : "⬜";
  return `╭─〔 TIC-TAC-TOE 🎮 〕─⬢\n┊ ${e(b[0])} | ${e(b[1])} | ${e(b[2])}   1 2 3\n┊ ───┼───┼───\n┊ ${e(b[3])} | ${e(b[4])} | ${e(b[5])}   4 5 6\n┊ ───┼───┼───\n┊ ${e(b[6])} | ${e(b[7])} | ${e(b[8])}   7 8 9\n╰────────────────────⬢`;
}
function checkWin(b, p) {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return wins.some(w => w.every(i => b[i] === p));
}
function isDraw(b) { return b.every(c => c !== ""); }
function robotMove(b) {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (let p of ["O","X"]) {
    for (let w of wins) {
      const vals = w.map(i => b[i]);
      if (vals.filter(v => v === p).length === 2 && vals.includes("")) return w[vals.indexOf("")];
    }
  }
  if (b[4] === "") return 4;
  const corners = [0,2,6,8].filter(i => b[i] === "");
  if (corners.length) return corners[Math.floor(Math.random()*corners.length)];
  const empty = b.map((v,i)=>v===""?i:-1).filter(i=>i!==-1);
  return empty[Math.floor(Math.random()*empty.length)];
}

module.exports = {
  name: "tictactoe",
  aliases: ["ttt","tictactoe","tictac","tttweb"],
  desc: "Tic Tac Toe vs Robot + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    // --- .tttweb - SEND HTML DASHBOARD AS FILE ---
    if (raw === ".tttweb" || raw === ".ttt dashboard" || raw === ".ttt html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "tictactoe.html",
        mimetype: "text/html",
        caption: `╭─〔 TIC-TAC-TOE DASHBOARD 🎮 〕─⬢\n┊ HTML Dashboard inside tic-tac-toe.js\n┊ Download and open in browser\n┊ Play vs Robot - Easy / Hard\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (raw === ".tttstop") { delete games[chatId]; return reply("Game stopped. .ttt to play again"); }

    if (raw === ".ttt" || raw === ".tictactoe") {
      games[chatId] = { board: Array(9).fill(""), player: sender };
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 TIC-TAC-TOE 🎮 〕─⬢\n┊ You: ❌ X | Robot: ⭕ O\n┊ You go first!\n┊\n┊ Play: .ttt <1-9> e.g. .ttt 5\n┊ Dashboard: .tttweb\n┊ Stop: .tttstop\n┊\n┊ ${render(Array(9).fill(""))}\n╰────────────────────⬢`
      }, { quoted: m });
    }

    if (raw.startsWith(".ttt")) {
      const g = games[chatId];
      if (!g) return reply("No game. Type .ttt to start");
      const num = parseInt(raw.replace(".ttt","").trim());
      if (!num || num < 1 || num > 9) return reply("Use .ttt <1-9> e.g. .ttt 5");
      const idx = num - 1;
      if (g.board[idx] !== "") return reply("That box is already taken!");
      g.board[idx] = "X";
      if (checkWin(g.board, "X")) { delete games[chatId]; return sock.sendMessage(chatId, { image:{url:PFP}, caption:`${render(g.board)}\n\n🏆 YOU WIN! 🎉` }, {quoted:m}); }
      if (isDraw(g.board)) { delete games[chatId]; return sock.sendMessage(chatId, { image:{url:PFP}, caption:`${render(g.board)}\n\n🤝 DRAW!` }, {quoted:m}); }
      const r = robotMove(g.board);
      g.board[r] = "O";
      if (checkWin(g.board, "O")) { delete games[chatId]; return sock.sendMessage(chatId, { image:{url:PFP}, caption:`${render(g.board)}\n\n🤖 ROBOT WINS! Try again - .ttt` }, {quoted:m}); }
      if (isDraw(g.board)) { delete games[chatId]; return sock.sendMessage(chatId, { image:{url:PFP}, caption:`${render(g.board)}\n\n🤝 DRAW!` }, {quoted:m}); }
      return sock.sendMessage(chatId, { image:{url:PFP}, caption:`${render(g.board)}\n\nYour turn! .ttt <1-9> | .tttweb for Dashboard` }, {quoted:m});
    }
  }
};
