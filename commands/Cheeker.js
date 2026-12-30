"use strict";
// FACELESS MD - CHECKERS (DRAUGHTS) GAME
// .checkers - Play info | .checkersweb - Get HTML Dashboard
// HTML DASHBOARD IS INSIDE THIS FILE - CHECKERS VS ROBOT

const PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

// ============ HTML DASHBOARD INSIDE JS ============
const HTML_DASHBOARD = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>FACELESS MD - Checkers vs Robot</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif}
  body{background:#0f0f0f;color:#fff;min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:15px}
  .header{text-align:center;margin:10px 0} .header h1{font-size:26px} .header p{color:#aaa;margin-top:4px}
  .score{display:flex;gap:10px;margin:8px 0}
  .score div{background:#1e1e1e;padding:10px 16px;border-radius:12px;text-align:center} .score b{font-size:20px;display:block}
  #status{font-size:16px;margin:8px 0;min-height:24px;text-align:center}
  .board{display:grid;grid-template-columns:repeat(8,46px);grid-template-rows:repeat(8,46px);border:3px solid #333;border-radius:8px;overflow:hidden;margin:10px 0}
  .cell{width:46px;height:46px;display:flex;align-items:center;justify-content:center;cursor:pointer}
  .cell.light{background:#ebecd0} .cell.dark{background:#8b5a2b}
  .cell.selected{outline:3px solid #00ff88;outline-offset:-3px} .cell.possible{outline:3px solid #ffcc00;outline-offset:-3px}
  .piece{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;border:2px solid #000}
  .piece.red{background:#ff4757;color:#fff} .piece.black{background:#222;color:#fff}
  .piece.king{border:3px solid gold}
  button{background:#00ff88;color:#000;border:none;padding:12px 22px;border-radius:10px;font-weight:bold;cursor:pointer;font-size:15px;margin:5px}
  button.secondary{background:#333;color:#fff}
  .captured{font-size:20px;min-height:26px}
  .moves{background:#1e1e1e;border-radius:12px;padding:10px;width:100%;max-width:368px;max-height:100px;overflow:auto;font-size:13px;line-height:1.6;margin-top:8px}
</style>
</head>
<body>
<div class="header"><h1>⚫ CHECKERS</h1><p>FACELESS MD - Play vs Robot 🤖</p></div>
<div class="score"><div>You 🔴<b id="youScore">0</b></div><div>Draw 🤝<b id="drawScore">0</b></div><div>Robot ⚫<b id="robotScore">0</b></div></div>
<div class="captured" id="capTop"></div>
<div id="status">Your turn! You are Red 🔴</div>
<div class="board" id="board"></div>
<div class="captured" id="capBottom"></div>
<div><button onclick="newGame()">🔄 New Game</button><button class="secondary" onclick="newGame()">↩️ Restart</button></div>
<div class="moves" id="moves">Moves will appear here...</div>
<script>
let board, turn, selected, possible, gameOver, scores={you:0,draw:0,robot:0}, moveHistory=[], capRed=[], capBlack=[];
function startBoard(){
  let b=Array(8).fill().map(()=>Array(8).fill(""));
  for(let r=0;r<3;r++) for(let c=0;c<8;c++) if((r+c)%2===1) b[r][c]="b";
  for(let r=5;r<8;r++) for(let c=0;c<8;c++) if((r+c)%2===1) b[r][c]="r";
  return b;
}
function newGame(){ board=startBoard(); turn="r"; selected=null; possible=[]; gameOver=false; moveHistory=[]; capRed=[]; capBlack=[]; document.getElementById("status").textContent="Your turn! You are Red 🔴"; document.getElementById("moves").textContent="Moves will appear here..."; render(); }
function inB(r,c){ return r>=0&&r<8&&c>=0&&c<8; }
function isKing(r,c){ return board[r][c] && board[r][c].length>1; }
function getMoves(r,c){
  let p=board[r][c]; if(!p) return [];
  let color=p[0], king=p.length>1, moves=[], jumps=[];
  let dirs = king ? [[-1,-1],[-1,1],[1,-1],[1,1]] : color==="r" ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]];
  for(let [dr,dc] of dirs){
    let nr=r+dr, nc=c+dc;
    if(inB(nr,nc) && !board[nr][nc]) moves.push({to:[nr,nc],jump:null});
    let jr=r+2*dr, jc=c+2*dc;
    if(inB(jr,jc) && board[nr][nc] && board[nr][nc][0]!==color && !board[jr][jc]) jumps.push({to:[jr,jc],jump:[nr,nc]});
  }
  return jumps.length ? jumps : moves;
}
function allMoves(color){
  let all=[], jumps=[];
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(board[r][c] && board[r][c][0]===color){
    for(let m of getMoves(r,c)){ let mv={from:[r,c],to:m.to,jump:m.jump}; if(m.jump) jumps.push(mv); else all.push(mv); }
  }
  return jumps.length ? jumps : all;
}
function doMove(from,to,jump){
  let [r,c]=from, [nr,nc]=to;
  let piece=board[r][c];
  board[nr][nc]=piece; board[r][c]="";
  if(jump){ let cap=board[jump[0]][jump[1]]; board[jump[0]][jump[1]]=""; if(cap[0]==="b") capRed.push(cap); else capBlack.push(cap); }
  // King
  if(piece==="r" && nr===0) board[nr][nc]="rK";
  if(piece==="b" && nr===7) board[nr][nc]="bK";
  let files="abcdefgh"; moveHistory.push(files[c]+(8-r)+" → "+files[nc]+(8-nr)+(jump?" x":""));
  document.getElementById("moves").textContent=moveHistory.join("  •  ");
  let redLeft=0, blackLeft=0;
  for(let row of board) for(let cell of row){ if(cell && cell[0]==="r") redLeft++; if(cell && cell[0]==="b") blackLeft++; }
  if(blackLeft===0){ document.getElementById("status").textContent="🏆 YOU WIN! 🎉"; scores.you++; updateScore(); gameOver=true; return true; }
  if(redLeft===0){ document.getElementById("status").textContent="🤖 ROBOT WINS!"; scores.robot++; updateScore(); gameOver=true; return true; }
  return false;
}
function render(){
  let el=document.getElementById("board"); el.innerHTML="";
  document.getElementById("capTop").textContent = capBlack.map(()=> "🔴").join(" ");
  document.getElementById("capBottom").textContent = capRed.map(()=> "⚫").join(" ");
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    let cell=document.createElement("div");
    cell.className="cell "+((r+c)%2===0?"light":"dark");
    let p=board[r][c];
    if(p){
      let d=document.createElement("div");
      d.className="piece "+(p[0]==="r"?"red":"black")+(p.length>1?" king":"");
      d.textContent = p.length>1 ? "👑" : p[0]==="r" ? "🔴" : "⚫";
      cell.appendChild(d);
    }
    if(selected && selected[0]===r && selected[1]===c) cell.classList.add("selected");
    if(possible.some(m=>m.to[0]===r&&m.to[1]===c)) cell.classList.add("possible");
    cell.onclick=()=>onCell(r,c);
    el.appendChild(cell);
  }
}
function onCell(r,c){
  if(gameOver || turn!=="r") return;
  let p=board[r][c];
  if(selected){
    let mv=possible.find(m=>m.to[0]===r&&m.to[1]===c);
    if(mv){
      let ended=doMove(selected,[r,c],mv.jump);
      selected=null; possible=[]; render();
      if(ended) return;
      turn="b"; document.getElementById("status").textContent="🤖 Robot thinking...";
      setTimeout(robotTurn, 500);
      return;
    }
  }
  if(p && p[0]==="r"){ selected=[r,c]; possible=getMoves(r,c); render(); }
  else { selected=null; possible=[]; render(); }
}
function robotTurn(){
  if(gameOver) return;
  let moves=allMoves("b");
  if(!moves.length){ document.getElementById("status").textContent="🏆 YOU WIN! Robot has no moves"; scores.you++; updateScore(); gameOver=true; return; }
  let jumps=moves.filter(m=>m.jump);
  let mv = jumps.length ? jumps[Math.floor(Math.random()*jumps.length)] : moves[Math.floor(Math.random()*moves.length)];
  let ended=doMove(mv.from, mv.to, mv.jump);
  turn="r"; render();
  if(!ended) document.getElementById("status").textContent="Your turn! You are Red 🔴";
}
function updateScore(){ document.getElementById("youScore").textContent=scores.you; document.getElementById("drawScore").textContent=scores.draw; document.getElementById("robotScore").textContent=scores.robot; }
newGame();
</script>
</body>
</html>`;
// ============ END HTML DASHBOARD ============

module.exports = {
  name: "checkers",
  aliases: ["checkers","checkersgame","checkersweb","draughts"],
  desc: "Checkers vs Robot + HTML Dashboard",
  category: "Fun",
  execute: async (a,b,c) => {
    let sock,m,from,reply;
    if (a?.sock) ({sock,m,from,reply}=a);
    else { sock=a; m=b; const ctx=c||{}; from=ctx.from||m?.key?.remoteJid; reply=ctx.reply; }
    if (!reply) reply = async (t)=>sock.sendMessage(from,{text:t},{quoted:m});
    const chatId = from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim().toLowerCase();

    if (raw === ".checkersweb" || raw === ".checkers dashboard" || raw === ".checkers html") {
      return sock.sendMessage(chatId, {
        document: Buffer.from(HTML_DASHBOARD, "utf-8"),
        fileName: "checkers.html",
        mimetype: "text/html",
        caption: `╭─〔 CHECKERS DASHBOARD ⚫ 〕─⬢\n┊ HTML Dashboard inside checkers.js\n┊ Download and open in browser\n┊ Play vs Robot - Red vs Black\n╰────────────────────⬢`
      }, { quoted: m });
    }
    if (raw === ".checkers" || raw === ".checkersgame" || raw === ".draughts") {
      return sock.sendMessage(chatId, {
        image: { url: PFP },
        caption: `╭─〔 CHECKERS ⚫ 〕─⬢\n┊ You: 🔴 Red | Robot: ⚫ Black\n┊\n┊ Checkers is best on Dashboard:\n┊ .checkersweb - Get HTML Dashboard\n┊ Download checkers.html → Open in browser → Play\n┊\n┊ Features: 8x8 Board, Jumps, King 👑, Captures, Score\n╰────────────────────⬢`
      }, { quoted: m });
    }
  }
};
