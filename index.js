const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const { getPairingCode, getAllSessions } = require("./lib/sessionManager");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// Home - pairing page
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// API: Get pairing code
app.post("/api/pair", async (req, res) => {
  try {
    let { number } = req.body;
    number = String(number || "").replace(/[^0-9]/g, "");
    if (!number || number.length < 10) return res.json({ success: false, error: "Enter valid WhatsApp number with country code. Example: 234807156915" });
    if (config.bannedNumbers.includes(number)) return res.json({ success: false, error: "This number is banned." });

    const result = await getPairingCode(number);
    if (result.error) return res.json({ success: false, error: result.error });
    res.json({ success: true, ...result });
  } catch (e) {
    res.json({ success: false, error: e.message });
  }
});

// API: List sessions (for main owner dashboard)
app.get("/api/sessions", (req, res) => {
  res.json({ success: true, bot: config.botName, sessions: getAllSessions() });
});

// API: Check one session status
app.get("/api/status/:number", (req, res) => {
  const all = getAllSessions();
  const found = all.find(s => s.number === req.params.number);
  res.json({ success: true, session: found || { number: req.params.number, status: "not-found" } });
});

app.listen(config.port, async () => {
  await fs.ensureDir(path.resolve(config.sessionDir));
  await fs.ensureDir(path.join(__dirname, "commands"));
  console.log(`\n🤖 ${config.botName} running`);
  console.log(`🌐 Pairing Page: http://localhost:${config.port}`);
  console.log(`👑 Main Owner: ${config.mainOwner[0]}`);
  console.log(`📁 Sessions folder: ${config.sessionDir}`);
  console.log(`📁 Commands folder: ./commands (empty, ready for you)\n`);
});
