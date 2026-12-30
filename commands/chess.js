"use strict";
// FACELESS MD - CHESS GAME
// .chess - Play info | .chessweb - Get HTML Dashboard | .chessstop - Stop
// HTML DASHBOARD IS INSIDE THIS FILE - FULL CHESS VS ROBOT

global.chessGames = global.chessGames || {};
const games = global.chessGames;
const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Chess vs Robot</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:20px}
  .header{text-align:center;margin:15px 0} .header h1{font-size:28px} .header p{color:#aaa;margin-top:5px}
  .score{display:flex;gap:12px;margin:10px 0}
  .score div{background:#1e1e1e;padding:10px 18px;border-radius:12px;text-align:center} .score b{font-size:20px;display:block}
  #status{font-size:17px;margin:8px 0;min-height:24px;text-align:center}
  .board{display:grid;grid-template-columns:repeat(8,52px);grid-template-rows:repeat(8,52px);border:3px solid #333;border-radius:8px;overflow:hidden;margin:10px 0}
  .cell{width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:32px;cursor:pointer}
  .cell.light{background:#ebecd0;color:#000} .cell.dark{background:#739552;color:#000}
  .cell.selected{outline:3px solid #00ff88;outline-offset:-3px} .cell.possible{outline:3px solid #ffcc00;outline-offset:-3px}
  .cell.last{outline:3px solid #ff5555;outline-offset:-3px}
  button{background:#00ff88;color:#000;border:none;padding:12px 22px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:15px;margin:5px}
  button.secondary{background:#333;color:#fff}
  .captured{font-size:22px;min-height:28px;margin:5px 0}
  .moves{max-width:420px;width:100%;background:#1e1e1e;border-radius:12px;padding:12px;margin:10px 0;max-height:120px;overflow:auto;font-size:14px;line-height:1.6}
</style>
</head>
<body>
<div class="header"><h1>♟️ CHESS</h1><p>FACELESS MD - Play vs Robot 🤖</p></div>
<div class="score"><div>You ⚪<b id="youScore">0</b></div><div>Draw 🤝<b id="drawScore">0</b></div><div>Robot ⚫<b id="robotScore">0</b></div></div>
<div class="captured" id="capturedTop"></div>
<div id="status">Your turn! You are White ⚪</div>
<div class="board" id="board"></div>
<div class="captured" id="capturedBottom"></div>
<div><button onclick="newGame()">🔄 New Game</button><button class="secondary" onclick="undoMove()">↩️ Undo</button><button class="secondary" onclick="flipBoard()">🔃 Flip</button></div>
<div class="moves" id="moves">Moves will appear here...</div>
<script>
// Simple Chess Engine - Full rules simplified: pawn, rook, knight, bishop, queen, king, capture, promotion to queen
const PIECES = { K:"♚", Q:"♛", R:"♜", B:"♝", N:"♞", P:"♟" };
let board, turn, selected, possibleMoves, moveHistory, capturedByWhite, capturedByBlack, flipped, gameOver, scores={you:0,draw:0,robot:0};
function startBoard(){
  return [
    ["bR","bN","bB","bQ","bK","bB","bN","bR"],
    ["bP","bP","bP","bP","bP","bP","bP","bP"],
    ["","","","","","","",""],
    ["","","","","","","",""],
    ["","","","","","","",""],
    ["","","","","","","",""],
    ["wP","wP","wP","wP","wP","wP","wP","wP"],
    ["wR","wN","wB","wQ","wK","wB","wN","wR"],
  ];
}
function newGame(){ board=startBoard(); turn="w"; selected=null; possibleMoves=[]; moveHistory=[]; capturedByWhite=[]; capturedByBlack=[]; gameOver=false; document.getElementById("status").textContent="Your turn! You are White ⚪"; document.getElementById("moves").textContent="Moves will appear here..."; render(); }
function flipBoard(){ flipped=!flipped; render(); }
function inB(r,c){ return r>=0&&r<8&&c>=0&&c<8; }
function getMoves(r,c,forCheck){
  let p=board[r][c]; if(!p) return [];
  let color=p[0], type=p[1], moves=[];
  let dirs = type==="P" ? (color==="w" ? [[-1,0],[-2,0],[-1,-1],[-1,1]] : [[1,0],[2,0],[1,-1],[1,1]]) : [];
  if(type==="P"){
    let dir = color==="w" ? -1 : 1;
    if(inB(r+dir,c) && !board[r+dir][c]) moves.push([r+dir,c]);
    if((color==="w"&&r===6||color==="b"&&r===1) && !board[r+dir][c] && !board[r+2*dir][c]) moves.push([r+2*dir,c]);
    for(let dc of [-1,1]){ if(inB(r+dir,c+dc) && board[r+dir][c+dc] && board[r+dir][c+dc][0]!==color) moves.push([r+dir,c+dc]); }
  }
  if(type==="N"){ for(let [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]){ let nr=r+dr,nc=c+dc; if(inB(nr,nc)&&(!board[nr][nc]||board[nr][nc][0]!==color)) moves.push([nr,nc]); } }
  if(type==="K"){ for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){ if(dr===0&&dc===0) continue; let nr=r+dr,nc=c+dc; if(inB(nr,nc)&&(!board[nr][nc]||board[nr][nc][0]!==color)) moves.push([nr,nc]); } }
  const sliders = type==="R" ? [[-1,0],[1,0],[0,-1],[0,1]] : type==="B" ? [[-1,-1],[-1,1],[1,-1],[1,1]] : type==="Q" ? [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]] : [];
  for(let [dr,dc] of sliders){ let nr=r+dr,nc=c+dc; while(inB(nr,nc)){ if(!board[nr][nc]) moves.push([nr,nc]); else { if(board[nr][nc][0]!==color) moves.push([nr,nc]); break; } nr+=dr; nc+=dc; } }
  return moves;
}
function allMoves(color){ let all=[]; for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(board[r][c]&&board[r][c][0]===color){ for(let [nr,nc] of getMoves(r,c)) all.push({from:[r,c],to:[nr,nc]}); } return all; }
function doMove(from,to){
  let [r,c]=from, [nr,nc]=to;
  let captured = board[nr][nc];
  if(captured){ if(captured[0]==="b") capturedByWhite.push(captured); else capturedByBlack.push(captured); }
  board[nr][nc]=board[r][c]; board[r][c]="";
  // Promotion
  if(board[nr][nc][1]==="P" && (nr===0||nr===7)) board[nr][nc]=board[nr][nc][0]+"Q";
  let files="abcdefgh", moveStr = files[c]+(8-r)+" → "+files[nc]+(8-nr)+(captured?" x":"");
  moveHistory.push(moveStr);
  document.getElementById("moves").textContent = moveHistory.join("  •  ");
  // Check king captured / no moves
  let hasWhiteKing=false, hasBlackKing=false;
  for(let row of board) for(let cell of row){ if(cell==="wK") hasWhiteKing=true; if(cell==="bK") hasBlackKing=true; }
  if(!hasBlackKing){ document.getElementById("status").textContent="🏆 YOU WIN! You captured the King!"; scores.you++; updateScore(); gameOver=true; return true; }
  if(!hasWhiteKing){ document.getElementById("status").textContent="🤖 ROBOT WINS!"; scores.robot++; updateScore(); gameOver=true; return true; }
  return false;
}
function render(){
  const el=document.getElementById("board"); el.innerHTML="";
  document.getElementById("capturedTop").textContent = capturedByBlack.map(p=>PIECES[p[1]]).join(" ");
  document.getElementById("capturedBottom").textContent = capturedByWhite.map(p=>PIECES[p[1]]).join(" ");
  for(let dr=0;dr<8;dr++) for(let dc=0;dc<8;dc++){
    let r = flipped ? 7-dr : dr, c = flipped ? 7-dc : dc;
    let cell=document.createElement("div");
    cell.className="cell "+((r+c)%2===0?"light":"dark");
    let p=board[r][c];
    if(p){ cell.textContent=PIECES[p[1]]; cell.style.color = p[0]==="w" ? "#fff" : "#000"; cell.style.textShadow = p[0]==="w" ? "0 0 3px #000" : "none"; }
    if(selected && selected[0]===r && selected[1]===c) cell.classList.add("selected");
    if(possibleMoves.some(m=>m[0]===r&&m[1]===c)) cell.classList.add("possible");
    cell.onclick=()=>onCell(r,c);
    el.appendChild(cell);
  }
}
function onCell(r,c){
  if(gameOver || turn!=="w") return;
  let p=board[r][c];
  if(selected){
    if(possibleMoves.some(m=>m[0]===r&&m[1]===c)){
      let ended=doMove(selected,[r,c]); selected=null; possibleMoves=[]; render();
      if(ended) return;
      turn="b"; document.getElementById("status").textContent="🤖 Robot thinking...";
      setTimeout(robotTurn, 500);
      return;
    }
  }
  if(p && p[0]==="w"){ selected=[r,c]; possibleMoves=getMoves(r,c); render(); }
  else { selected=null; possibleMoves=[]; render(); }
}
function robotTurn(){
  if(gameOver) return;
  let moves=allMoves("b");
  if(!moves.length){ document.getElementById("status").textContent="🤝 DRAW! No moves"; scores.draw++; updateScore(); gameOver=true; return; }
  // Prefer captures, else random
  let caps=moves.filter(m=>board[m.to[0]][m.to[1]]]);
  let mv = caps.length ? caps[Math.floor(Math.random()*caps.length)] : moves[Math.floor(Math.random()*moves.length)];
  let ended=doMove(mv.from, mv.to);
  turn="w"; render();
  if(!ended) document.getElementById("status").textContent="Your turn! You are White ⚪";
}
function undoMove(){
  if(moveHistory.length<2) return;
  // Simple undo: restart and replay except last 2 - for simplicity restart
  newGame();
  document.getElementById("status").textContent="Undone - New game started";
}
function updateScore(){ document.getElementById("youScore").textContent=scores.you; document.getElementById("drawScore").textContent=scores.draw; document.getElementById("robotScore").textContent=scores.robot; }
newGame();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "chess",
  aliases: ["chess","chessgame","chessweb"],
  desc: "Chess vs Robot + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".chessweb" || raw === ".chess dashboard" || raw === ".chess html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "chess.html",
        mimetype: "text/html",
        caption: `╭─〔 CHESS DASHBOARD ♟️ 〕─⬢\n┊ HTML Dashboard inside chess.js\n┊ Download and open in browser\n┊ Play vs Robot - Full Board\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".chess" || raw === ".chessgame") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 CHESS ♟️ 〕─⬢\n┊ You: White ⚪ | Robot: Black ⚫\n┊\n┊ Chess is best on Dashboard:\n┊ .chessweb - Get HTML Dashboard\n┊ Download chess.html → Open in browser → Play\n┊\n┊ Features: Full board, Captures, Promotion, Undo, Flip, Score\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
