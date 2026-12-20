const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
// FIX: File is lib/sessionManager.js (lowercase m) - capital M fails on Linux / Render
const { getPairingCode, getAllSessions, startAllSessions } = require("./lib/sessionManager");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ===== FACELESS X BOT - DASHBOARD PIN =====
const DASHBOARD_PIN = String(process.env.DASHBOARD_PIN || "123456").trim();
console.log("🔒 Dashboard PIN set:", DASHBOARD_PIN ? "YES" : "NO");

function checkPin(req, res, next) {
  const pin = String(req.headers["x-dashboard-pin"] || req.body?.pin || "").trim();
  if (pin === DASHBOARD_PIN) return next();
  return res.status(401).json({ success: false, ok: false, error: "unauthorized - wrong PIN" });
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ===== ADDED: Dashboard was calling these, they didn't exist =====
app.get("/api/status", (req, res) => {
  res.json({ ok: true, success: true, bot: config.botName || "FACELESS X BOT", online: true, time: new Date().toISOString() });
});

app.post("/api/auth", (req, res) => {
  const pin = String(req.body?.pin || "").trim();
  if (pin === DASHBOARD_PIN) return res.json({ ok: true, success: true });
  return res.json({ ok: false, success: false, error: "Wrong PIN - check Render DASHBOARD_PIN" });
});
// ===== END ADDED =====

app.post("/api/pair", checkPin, async (req, res) => {
  try {
    let { number } = req.body;
    number = String(number || "").replace(/[^0-9]/g, "");
    if (!number || number.length < 10) return res.json({ success: false, error: "Enter valid WhatsApp number with country code. Example: 2348012345678" });
    // NO whitelist here. Anyone with PIN can link any number, even if NOT in SESSIONS list.
    // NO global banned check here - banned is per-session, handled in sessionmanager.js
    const result = await getPairingCode(number);
    if (!result || result.error) return res.json({ success: false, error: result?.error || "Failed to get pairing code" });
    res.json({ success: true, ...result });
  } catch (e) {
    console.error("[PAIR API]", e);
    res.json({ success: false, error: e.message });
  }
});

app.get("/api/sessions", checkPin, (req, res) => {
  try { res.json({ success: true, bot: config.botName, sessions: getAllSessions() }); }
  catch (e) { res.json({ success: false, error: e.message }); }
});

app.get("/api/status/:number", checkPin, (req, res) => {
  try {
    const num = String(req.params.number || "").replace(/[^0-9]/g, "");
    const all = getAllSessions();
    // Match by requested number OR real paired botId
    const found = all.find(s => s.number === num || s.botId === num);
    res.json({ success: true, session: found || { number: num, status: "not-found" } });
  } catch (e) { res.json({ success: false, error: e.message }); }
});

const PORT = process.env.PORT || config.port || 3000;
app.listen(PORT, async () => {
  await fs.ensureDir(path.resolve(config.sessionDir || "./faceless_sessions"));
  await fs.ensureDir(path.join(__dirname, "Commands"));
  console.log(`\n🤖 ${config.botName || "FACELESS X BOT"} running`);
  console.log(`🌐 Pairing Page: http://localhost:${PORT}`);
  console.log(`📁 Sessions folder: ${config.sessionDir || "./faceless_sessions"}`);
  // Auto-start SESSIONS list on boot - if empty, nothing starts, anyone can still link later via /api/pair
  try {
    const started = await startAllSessions();
    if (started.length > 0) console.log(`📱 Auto-started sessions:`, started);
    else console.log(`📱 No SESSIONS in .env - waiting for anyone to link via pairing page.`);
  } catch (e) {
    console.log("[START SESSIONS]", e.message);
  }
  console.log("");
});
