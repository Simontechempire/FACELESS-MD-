"use strict";
// FACELESS MD - QUIZ - EXACTLY AS SPEC
// 1. Subject -> 2. Difficulty -> 3. Count -> 4. Questions A/B/C/D -> 5. 10min Timer -> 6. Group Mode -> 7. Marking -> 8. Leaderboard
// NO QUESTIONS IN FILE - AI GENERATES VIA OPENROUTER - OPENROUTER_API_KEY IN .ENV
// MODEL: z-ai/glm-5.3:free

const QUIZ_PFP = "https://i.postimg.cc/DzMnB7gc/file-000000006b4c821099c0cb9b93ea1c17.png";

global.quizGames = global.quizGames || {};
global.quizBoard = global.quizBoard || {};
global.quizHistory = global.quizHistory || {};
const games = global.quizGames;
const board = global.quizBoard;
const history = global.quizHistory;

// --- 1. SUBJECTS - EXPANDABLE ---
const SUBJECTS = [
  "English","Mathematics","Chemistry","Physics","E-commerce","CRS","Sports","General Knowledge",
  "Home Economics","Financial Accounting","Geography","Computer Science","Agricultural Science",
  "Literature","Marketing","Biology","Economics","Government","Civic Education","History",
  "Literature in English","Commerce","Insurance","Business Studies","Technical Drawing",
  "Further Mathematics","Statistics","Psychology","Sociology","Anatomy","Law","Programming",
  "Web Development","Artificial Intelligence","Cybersecurity","Entrepreneurship","Current Affairs",
  "Nigerian History","World History","Bible Knowledge","Islamic Religious Studies","Random"
];
const DIFFS = ["EASY","MEDIUM","HARD"];
const COUNTS = [5,10,15,20,30,50,100];

// --- AI GENERATE ---
async function generateQuestions(subject, difficulty, count) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("NO_API_KEY");
  const realSubject = subject === "Random" ? SUBJECTS[Math.floor(Math.random() * (SUBJECTS.length - 1))] : subject;
  const realCount = Math.min(count, 20); // AI generates 20 max per call, loop if more
  let all = [];
  let needed = count;
  while (all.length < count) {
    const batch = Math.min(realCount, needed);
    const prompt = `Generate ${batch} ${difficulty} ${realSubject} quiz questions for Nigerian students.
Return ONLY valid JSON array, no markdown.
Format: [{"q":"question","options":["A","B","C","D"],"answer":0,"explain":"1 sentence"}]
Rules: answer 0-3, 4 options, ${difficulty} ONLY - Easy=basic only, Medium=understanding/application only, Hard=advanced only, NEVER mix difficulty. ${realSubject} ONLY, never switch to other subject. No repeated questions.`;
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json", "HTTP-Referer": "https://faceless-md", "X-Title": "Faceless MD Quiz" },
      body: JSON.stringify({ model: "z-ai/glm-5.3:free", messages: [{ role: "user", content: prompt }], temperature: 0.7, max_tokens: 4000 })
    });
    const data = await res.json();
    let text = data?.choices?.[0]?.message?.content || "";
    text = text.replace(/```json|```/g, "").trim();
    const s = text.indexOf("["), e = text.lastIndexOf("]");
    if (s !== -1 && e !== -1) text = text.slice(s, e + 1);
    const parsed = JSON.parse(text);
    const clean = parsed.filter(q => q.q && q.options?.length === 4 && typeof q.answer === "number").map(q => ({ subject: realSubject, difficulty, q: q.q, options: q.options, answer: q.answer, explain: q.explain || "" }));
    all.push(...clean); needed = count - all.length;
    if (clean.length === 0) break;
  }
  return { realSubject, questions: all.slice(0, count) };
}

// --- 4+5. SEND QUESTION - 10 MIN TIMER ---
async function sendQuestion(sock, chatId) {
  const g = games[chatId]; if (!g || g.step !== "playing") return;
  const q = g.questions[g.index]; if (!q) return finishQuiz(sock, chatId);
  if (g.timer) clearTimeout(g.timer);
  g.answers = {}; // group mode: each participant 1 vote
  g.answeredCount = 0;

  await sock.sendMessage(chatId, {
    image: { url: QUIZ_PFP },
    caption: `╭─〔 FACELESS QUIZ BOT 〕─⬢\n┊ LIVE EXAM\n┊ 🧪 ${g.subject} Examination\n┊ ${g.difficulty} | Question ${g.index + 1}/${g.questions.length}\n┊ ⏳ 10:00 | Answer hidden until timeout\n┊\n┊ ${q.q}\n┊\n┊ A. ${q.options[0]}\n┊ B. ${q.options[1]}\n┊ C. ${q.options[2]}\n┊ D. ${q.options[3]}\n╰────────────────────⬢`,
    footer: "FACELESS MD - QUIZ",
    buttons: [
      { buttonId: `quiz_A_${g.index}`, buttonText: { displayText: "A" } },
      { buttonId: `quiz_B_${g.index}`, buttonText: { displayText: "B" } },
      { buttonId: `quiz_C_${g.index}`, buttonText: { displayText: "C" } },
      { buttonId: `quiz_D_${g.index}`, buttonText: { displayText: "D" } },
    ],
    headerType: 4,
  });

  // 10:00 countdown - 600000ms
  g.timer = setTimeout(async () => {
    if (!games[chatId]) return;
    const gg = games[chatId];
    const qq = gg.questions[gg.index];
    // Mark all participants
    let lines = [];
    for (const [jid, ans] of Object.entries(gg.answers)) {
      const ok = ans === qq.answer;
      if (ok) { gg.scores[jid] = (gg.scores[jid] || 0) + 1; board[jid] = (board[jid] || 0) + 10; }
      lines.push(`@${jid.split('@')[0]}: ${["A","B","C","D"][ans]} - ${ok ? "Correct ✅" : "Wrong ❌"}`);
    }
    if (lines.length === 0) lines.push("No answer - Timeout ⏳");
    await sock.sendMessage(chatId, {
      text: `╭─〔 ANSWER REVEALED 〕─⬢\n┊ Correct: ${["A","B","C","D"][qq.answer]}. ${qq.options[qq.answer]}\n┊ ${qq.explain}\n┊\n┊ ${lines.join("\n┊ ")}\n╰────────────────────⬢`,
      mentions: Object.keys(gg.answers)
    });
    gg.index++;
    if (gg.index >= gg.questions.length) return finishQuiz(sock, chatId);
    await sock.sendMessage(chatId, { text: `Next question loading... Question ${gg.index + 1}/${gg.questions.length}` });
    sendQuestion(sock, chatId);
  }, 10 * 60 * 1000);
}

async function finishQuiz(sock, chatId) {
  const g = games[chatId]; if (!g) return;
  if (g.timer) clearTimeout(g.timer);
  const total = g.questions.length;
  // Group leaderboard + Individual result
  const players = Object.keys(g.scores).length ? Object.keys(g.scores) : [g.player];
  let resultLines = players.map(jid => {
    const correct = g.scores[jid] || 0;
    const pct = Math.round(correct / total * 100);
    const remark = pct >= 80 ? "Very Good!" : pct >= 60 ? "Good" : pct >= 40 ? "Fair" : "Try again";
    history[jid] = history[jid] || []; history[jid].push({ subject: g.subject, correct, total, pct, date: new Date().toISOString() });
    return `@${jid.split('@')[0]}: ${correct}/${total} (${pct}%) - ${remark}`;
  }).join("\n┊ ");

  // Main player for DM
  const mainCorrect = g.scores[g.player] || 0;
  const mainPct = Math.round(mainCorrect / total * 100);
  delete games[chatId];
  return sock.sendMessage(chatId, {
    image: { url: QUIZ_PFP },
    caption: `╭─〔 🏆 EXAMINATION COMPLETED 〕─⬢\n┊ Subject: ${g.subject} | ${g.difficulty}\n┊ Score: ${mainCorrect}/${total} (${mainPct}%) - ${mainPct >= 80 ? "Very Good!" : "Keep practising!"}\n┊\n┊ ✅ Correct: ${mainCorrect}\n┊ ❌ Wrong: ${total - mainCorrect}\n┊ 📝 Total: ${total}\n┊\n┊ GROUP RESULTS:\n┊ ${resultLines}\n┊\n┊ .quiz to play again | .quizrank\n╰────────────────────⬢`,
    mentions: players
  });
}

module.exports = {
  name: "quiz",
  aliases: ["quiz","trivia","quizrank","quizstats","quizstop","dailyquiz","quizhistory","quizleaderboard"],
  desc: "Complete Quiz System - AI Generates",
  category: "Fun",
  execute: async (a, b, c) => {
    let sock, m, from, reply;
    if (a?.sock) ({ sock, m, from, reply } = a);
    else { sock = a; m = b; const ctx = c || {}; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply; }
    if (!reply) reply = async (t) => sock.sendMessage(from, { text: t }, { quoted: m });
    const chatId = from;
    const sender = m?.key?.participant || m?.key?.remoteJid || from;
    const raw = (m?.message?.conversation || m?.message?.extendedTextMessage?.text || "").trim();
    const lower = raw.toLowerCase();
    const cmd = lower.split(" ")[0].replace(".", "").replace("/", "");
    const btnId = m?.message?.buttonsResponseMessage?.selectedButtonId || "";

    // --- BUTTON HANDLER ---
    if (btnId.startsWith("quiz_") || btnId.startsWith("qsub_") || btnId.startsWith("qdiff_") || btnId.startsWith("qcount_")) {
      // 1. SUBJECT SELECT
      if (btnId.startsWith("qsub_")) {
        const g = games[chatId]; if (!g) return;
        const idx = parseInt(btnId.split("_")[1]);
        g.subject = SUBJECTS[idx] || "Random";
        g.step = "difficulty";
        return sock.sendMessage(chatId, {
          image: { url: QUIZ_PFP },
          caption: `╭─〔 ⚡ SELECT DIFFICULTY 〕─⬢\n┊ Subject: ${g.subject}\n┊ Choose level:\n┊ 🟢 EASY - Beginner\n┊ 🟡 MEDIUM - Intermediate\n┊ 🔴 HARD - Advanced\n╰────────────────────⬢`,
          footer: "FACELESS MD",
          buttons: DIFFS.map((d, i) => ({ buttonId: `qdiff_${i}`, buttonText: { displayText: d } })),
          headerType: 4,
        }, { quoted: m });
      }
      // 2. DIFFICULTY SELECT - STRICT
      if (btnId.startsWith("qdiff_")) {
        const g = games[chatId]; if (!g) return;
        g.difficulty = DIFFS[parseInt(btnId.split("_")[1])];
        g.step = "count";
        return sock.sendMessage(chatId, {
          image: { url: QUIZ_PFP },
          caption: `╭─〔 📝 HOW MANY QUESTIONS? 〕─⬢\n┊ Subject: ${g.subject} | ${g.difficulty}\n┊ Choose examination length\n╰────────────────────⬢`,
          footer: "FACELESS MD",
          buttons: COUNTS.slice(0, 4).map((n, i) => ({ buttonId: `qcount_${n}`, buttonText: { displayText: `${n} Questions` } })),
          headerType: 4,
        }, { quoted: m });
      }
      // 3. COUNT SELECT + AI GENERATE
      if (btnId.startsWith("qcount_")) {
        const g = games[chatId]; if (!g) return;
        g.count = parseInt(btnId.split("_")[1]);
        g.step = "generating";
        await reply(`╭─〔 AI GENERATING 🤖 〕─⬢\n┊ Subject: ${g.subject}\n┊ Difficulty: ${g.difficulty} ONLY\n┊ Questions: ${g.count}\n┊ Please wait...\n╰────────────────────⬢`);
        try {
          const { realSubject, questions } = await generateQuestions(g.subject, g.difficulty, g.count);
          g.subject = realSubject; g.questions = questions; g.index = 0; g.scores = {}; g.answers = {}; g.step = "playing";
          await sock.sendMessage(chatId, { image: { url: QUIZ_PFP }, caption: `╭─〔 QUIZ STARTED 🎓 〕─⬢\n┊ ${realSubject} | ${g.difficulty} | ${questions.length} Questions | ⏳ 10:00 each\n╰────────────────────⬢` }, { quoted: m });
          return sendQuestion(sock, chatId);
        } catch (e) {
          delete games[chatId];
          if (e.message === "NO_API_KEY") return reply("❌ OPENROUTER_API_KEY not in .env");
          return reply("❌ AI failed. Try .quiz again");
        }
      }
      // 4. ANSWER - GROUP MODE: 1 vote per person, answer hidden until timeout
      if (btnId.startsWith("quiz_")) {
        const g = games[chatId];
        if (!g || g.step !== "playing") return reply("No active quiz. Type .quiz");
        if (g.answers[sender] !== undefined) return reply("You already answered this question! Wait for timeout.");
        const letter = btnId.split("_")[1];
        const idx = ["A","B","C","D"].indexOf(letter);
        g.answers[sender] = idx;
        return reply(`╭─〔 ANSWER LOCKED 🔒 〕─⬢\n┊ @${sender.split('@')[0]} chose ${letter}\n┊ Answer hidden until ⏳ 10:00 timeout\n╰────────────────────⬢`);
      }
      return;
    }

    // --- COMMANDS ---
    if (cmd === "quizrank" || cmd === "quizleaderboard") {
      const s = Object.entries(board).sort((x, y) => y[1] - x[1]).slice(0, 10);
      if (!s.length) return reply("No scores yet. Play .quiz");
      return sock.sendMessage(chatId, { text: `╭─〔 LEADERBOARD 🏆 〕─⬢\n┊ ${s.map(([j, p], i) => `${i + 1}. @${j.split('@')[0]} - ${p} pts`).join("\n┊ ")}\n╰────────────────────⬢`, mentions: s.map(([j]) => j) }, { quoted: m });
    }
    if (cmd === "quizstats") {
      const h = history[sender] || [];
      const last = h[h.length - 1];
      return reply(`╭─〔 QUIZ STATS 〕─⬢\n┊ Points: ${board[sender] || 0}\n┊ Exams: ${h.length}\n┊ Last: ${last ? `${last.subject} ${last.correct}/${last.total} (${last.pct}%)` : "None"}\n╰────────────────────⬢`);
    }
    if (cmd === "quizhistory") {
      const h = (history[sender] || []).slice(-5);
      if (!h.length) return reply("No history yet.");
      return reply(`╭─〔 QUIZ HISTORY 〕─⬢\n┊ ${h.map(x => `${x.subject}: ${x.correct}/${x.total}`).join("\n┊ ")}\n╰────────────────────⬢`);
    }
    if (cmd === "quizstop") {
      if (games[chatId]) { clearTimeout(games[chatId].timer); delete games[chatId]; return reply("Quiz stopped."); }
      return reply("No active quiz.");
    }
    if (cmd === "dailyquiz") {
      // Daily = Random subject, Medium, 10
      if (games[chatId]) return reply("Quiz already running!");
      games[chatId] = { player: sender, subject: "Random", difficulty: "MEDIUM", count: 10, step: "generating", scores: {}, answers: {} };
      await reply("Daily Challenge - AI Generating...");
      try {
        const { realSubject, questions } = await generateQuestions("Random", "MEDIUM", 10);
        games[chatId].subject = realSubject; games[chatId].questions = questions; games[chatId].index = 0; games[chatId].step = "playing";
        return sendQuestion(sock, chatId);
      } catch { delete games[chatId]; return reply("AI failed. Try again."); }
    }

    // --- /quiz /trivia START - 1. SUBJECT KEYBOARD ---
    if (cmd === "quiz" || cmd === "trivia") {
      if (games[chatId]) return reply("Quiz already running! .quizstop to stop");
      // NOTE: Bot auto-generates subject if user types .quiz random - but spec says show keyboard
      // We show keyboard, Random = bot auto-generates
      games[chatId] = { player: sender, subject: null, difficulty: null, count: 10, step: "subject", scores: {}, answers: {} };
      // First 12 subjects as buttons (WhatsApp max 3-4 buttons per message, so we send list + first page)
      // To keep WhatsApp compatible, we send text list + Random button
      return sock.sendMessage(chatId, {
        image: { url: QUIZ_PFP },
        caption: `╭─〔 🎓 QUIZ & TRIVIA 〕─⬢\n┊ Select your preferred subject to begin:\n┊\n┊ English, Mathematics, Chemistry, Physics, E-commerce, CRS, Sports, General Knowledge, Home Economics, Financial Accounting, Geography, Computer Science, Agricultural Science, Literature, Marketing, Random\n┊\n┊ + Biology, Economics, Government, Civic Education, History, Literature in English, Commerce, Insurance, Business Studies, Technical Drawing, Further Mathematics, Statistics, Psychology, Sociology, Anatomy, Law, Programming, Web Development, AI, Cybersecurity, Entrepreneurship, Current Affairs, Nigerian History, World History, Bible Knowledge, Islamic Religious Studies\n┊\n┊ Type: .quiz <subject>\n┊ Example: .quiz chemistry\n┊ Or tap Random - Bot auto-generates subject\n╰────────────────────⬢`,
        footer: "FACELESS MD - QUIZ",
        buttons: [
          { buttonId: `qsub_${SUBJECTS.indexOf("Mathematics")}`, buttonText: { displayText: "Mathematics" } },
          { buttonId: `qsub_${SUBJECTS.indexOf("Chemistry")}`, buttonText: { displayText: "Chemistry" } },
          { buttonId: `qsub_${SUBJECTS.indexOf("English")}`, buttonText: { displayText: "English" } },
          { buttonId: `qsub_${SUBJECTS.indexOf("Random")}`, buttonText: { displayText: "Random 🎲" } },
        ],
        headerType: 4,
      }, { quoted: m });
    }
  }
};
