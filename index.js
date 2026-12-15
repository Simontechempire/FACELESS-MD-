const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const { getPairingCode, getAllSessions } = require("./lib/sessionManager");
const privacy = require('./Commands/ownerprivacy');
// On every message, BEFORE commands:
const mode = require('./Commands/mode');
// BEFORE running any command:
if (!mode.canUse(sock, m, sender, from, config, isOwner)) {
  // Private: ignore non-owner. Modest: ignore DM
  return;
}
// For modest: block fun/NSFW
if ((globalThis.botMode === "modest" || mode.load(digits(sock.user.id)).mode === "modest") && mode.isBlockedInModest(cmd.category, cmd.name)) {
  return reply("🤲 Modest mode: This command is disabled.");
}
const blocked = await privacy.onMessage({ sock, m, from, sender, text, config, isOwner });
if (blocked) return; // Don't reply
// On call:
sock.ev.on('call', async ([call]) => { await privacy.onCall({ sock, call, config }); });
const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.post("/api/pair", async (req, res) => {
  try {
    let { number } = req.body;
    number = String(number || "").replace(/[^0-9]/g, "");
    if (!number || number.length < 10) return res.json({ success: false, error: "Enter valid WhatsApp number with country code. Example: 234807156915" });
    const banned = Array.isArray(config.bannedNumbers) ? config.bannedNumbers : [];
    if (banned.includes(number)) return res.json({ success: false, error: "This number is banned." });
    const result = await getPairingCode(number);
    if (!result || result.error) return res.json({ success: false, error: result?.error || "Failed to get pairing code" });
    res.json({ success: true, ...result });
  } catch (e) {
    console.error("[PAIR API]", e);
    res.json({ success: false, error: e.message });
  }
});

app.get("/api/sessions", (req, res) => {
  try { res.json({ success: true, bot: config.botName, sessions: getAllSessions() }); }
  catch (e) { res.json({ success: false, error: e.message }); }
});

app.get("/api/status/:number", (req, res) => {
  try {
    const all = getAllSessions();
    const found = all.find(s => s.number === req.params.number);
    res.json({ success: true, session: found || { number: req.params.number, status: "not-found" } });
  } catch (e) { res.json({ success: false, error: e.message }); }
});

const PORT = config.port || 3000;
app.listen(PORT, async () => {
  await fs.ensureDir(path.resolve(config.sessionDir || "./sessions"));
  await fs.ensureDir(path.join(__dirname, "commands"));
  console.log(`\n🤖 ${config.botName || "FACELESS X MD"} running`);
  console.log(`🌐 Pairing Page: http://localhost:${PORT}`);
  console.log(`👑 Main Owner: ${(config.mainOwner && config.mainOwner[0]) || "Not set"}`);
  console.log(`📁 Sessions folder: ${config.sessionDir || "./sessions"}\n`);
});
