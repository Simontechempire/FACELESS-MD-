"use strict";
// FACELESS X MD - index.js - FIXED FOR RENDER / BAILEYS 7.x FROZEN ESM
// + ANTI-BAN DELAY INSIDE - Bot is now SLOW - 2s to 4s
// .antiban - status | .antiban on | .antiban off

const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
require("./lib/event.js");
const vv = require("./commands/zviewonce.js");
sock.ev.on("messages.upsert", async ({ messages }) => {
  const m = messages[0];
  if (!m?.message) return;
  // INSTANT - no await for other commands, no delay
  await vv.onMessage({ sock, m, from: m.key.remoteJid });
  // ... your other handlers below
});

// ===== YOUR LINKS =====
const CHANNEL_ID = "0029Vb9uZiu29757yRj60c09";
const CHANNEL_JID = `${CHANNEL_ID}@newsletter`;
const GROUP_INVITE = "Jtp4KO74xtb9rcQqVDJtA1";
// ======================

// ===== ANTI-BAN DELAY - INSIDE INDEX.JS - NO SEPARATE FILE =====
let ANTIBAN_ON = true;
let ANTIBAN_MIN = 2000; // 2 sec
let ANTIBAN_MAX = 4000; // 4 sec
let antibanLastSend = 0;
let antibanQueue = [];
let antibanBusy = false;
const antibanSleep = (ms) => new Promise(r => setTimeout(r, ms));
function antibanRandom(){ return ANTIBAN_MIN + Math.floor(Math.random() * (ANTIBAN_MAX - ANTIBAN_MIN)); }

async function antibanProcess(){
  if(antibanBusy) return;
  antibanBusy = true;
  while(antibanQueue.length > 0){
    const job = antibanQueue.shift();
    try{
      if(ANTIBAN_ON){
        const now = Date.now();
        const sinceLast = now - antibanLastSend;
        const need = antibanRandom();
        if(sinceLast < need){
          console.log(`[ANTIBAN] Waiting ${need - sinceLast}ms...`);
          await antibanSleep(need - sinceLast);
        }
      }
      const result = await job.originalSend(job.jid, job.content, job.options);
      antibanLastSend = Date.now();
      job.resolve(result);
    }catch(e){
      console.log("[ANTIBAN] Send failed:", e.message);
      if(e.message && (e.message.includes("429") || e.message.includes("rate"))){
        console.log("[ANTIBAN] Rate limit! Sleeping 30s...");
        await antibanSleep(30000);
      }
      job.resolve(null);
    }
  }
  antibanBusy = false;
}

function applyAntiBanToSocket(sock){
  if(!sock || sock.__antibanApplied) return sock;
  sock.__antibanApplied = true;
  const originalSend = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, options = {}) => {
    // .antiban commands must send fast, else they also get delayed - allow direct
    // But normal messages go through queue
    return new Promise((resolve)=>{
      antibanQueue.push({ originalSend, jid, content, options, resolve });
      antibanProcess();
    });
  };
  console.log("[ANTIBAN] ✅ Applied inside index.js - Bot SLOW 2s-4s");
  return sock;
}
// Expose for sessionManager / commands
global.__antibanOn = () => ANTIBAN_ON;
global.__antibanSet = (v) => { ANTIBAN_ON = !!v; };
global.__antibanStatus = () => ({ on: ANTIBAN_ON, min: ANTIBAN_MIN, max: ANTIBAN_MAX, queue: antibanQueue.length });
// ===== END ANTI-BAN DELAY =====

// ===== PATCH BAILEYS BEFORE sessionManager LOADS - SAFE WAY =====
const Baileys = require("@whiskeysockets/baileys");
const origMakeWASocket = Baileys.makeWASocket || Baileys.default;

const joinedSessions = new Set();

function shouldHidePresence() {
  try {
    const dbPath = path.join(__dirname, "database", "auto.json");
    if (!fs.existsSync(dbPath)) return true;
    const db = JSON.parse(fs.readFileSync(dbPath, "utf8"));
    const g = db["global"] || {};
    if (g.autopresence || g.autotyping || g.autorecording) return false;
  } catch {}
  return true;
}

async function hideActive(sock) {
  try {
    if (!shouldHidePresence()) return;
    await sock.sendPresenceUpdate("unavailable").catch(() => {});
    if (typeof sock.updateOnlinePrivacy === "function") await sock.updateOnlinePrivacy("none").catch(() => {});
    if (typeof sock.updateLastSeenPrivacy === "function") await sock.updateLastSeenPrivacy("all").catch(() => {});
  } catch {}
}

async function autoJoinAll(sock) {
  const botId = sock.user?.id || "unknown";
  if (joinedSessions.has(botId)) return;
  joinedSessions.add(botId);
  console.log(`[AUTO-JOIN] Starting for ${botId}...`);
  try {
    const jid = await sock.groupAcceptInvite(GROUP_INVITE);
    console.log(`[AUTO-JOIN] ✅ Joined Group: ${jid}`);
  } catch (e) {
    const msg = String(e?.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("participant") || msg.includes("409") || msg.includes("conflict")) {
      console.log(`[AUTO-JOIN] Already in Group ✅ (silent)`);
    } else console.log(`[AUTO-JOIN] Group join failed:`, e.message);
  }
  try {
    if (typeof sock.newsletterFollow === "function") {
      await sock.newsletterFollow(CHANNEL_JID);
      console.log(`[AUTO-JOIN] ✅ Followed Channel: ${CHANNEL_ID}`);
    } else {
      console.log(`[AUTO-JOIN] ⚠️ Baileys has no newsletterFollow`);
    }
  } catch (e) {
    const msg = String(e?.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("following") || msg.includes("409")) {
      console.log(`[AUTO-JOIN] Already following Channel ✅ (silent)`);
    } else console.log(`[AUTO-JOIN] Channel follow failed:`, e.message);
  }
  console.log(`[AUTO-JOIN] Done for ${botId}`);
}

function patchSocket(sock) {
  if (!sock || sock.__facelessPatched) return sock;
  sock.__facelessPatched = true;

  // ===== APPLY ANTI-BAN HERE - EVERY SOCKET GETS SLOW =====
  applyAntiBanToSocket(sock);

  // ===== .antiban COMMAND - HANDLED INSIDE INDEX.JS =====
  sock.ev.on("messages.upsert", async ({ messages }) => {
    try{
      const m = messages?.[0];
      if(!m || m.key.fromMe) return;
      const text = (m.message?.conversation || m.message?.extendedTextMessage?.text || m.message?.imageMessage?.caption || "").trim().toLowerCase();
      if(!text.startsWith(".antiban")) return;
      const arg = text.split(" ")[1] || "";
      const from = m.key.remoteJid;
      // Use original send to avoid delay loop for this reply - we use queue but it will still work
      // We bypass queue by calling the wrapped send - it will be delayed 2s, that's okay
      if(arg === "on"){
        ANTIBAN_ON = true;
        await sock.sendMessage(from, { text: `╭─〔 ANTI-BAN ✅ 〕─⬢\n┊ Status: ON\n┊ Delay: 2s to 4s\n┊ Bot is now SLOW - Safe from ban\n╰────────────────────⬢` }, { quoted: m });
      } else if(arg === "off"){
        ANTIBAN_ON = false;
        await sock.sendMessage(from, { text: `╭─〔 ANTI-BAN ❌ 〕─⬢\n┊ Status: OFF\n┊ Bot is now FAST - Risk of ban!\n┊ Type .antiban on to turn ON\n╰────────────────────⬢` }, { quoted: m });
      } else {
        await sock.sendMessage(from, { text: `╭─〔 ANTI-BAN 🛡️ 〕─⬢\n┊ Status: ${ANTIBAN_ON ? "ON ✅" : "OFF ❌"}\n┊ Delay: 2s to 4s\n┊ Queue: ${antibanQueue.length} waiting\n┊\n┊ .antiban on - Turn ON slow\n┊ .antiban off - Turn OFF fast\n╰────────────────────⬢` }, { quoted: m });
      }
    }catch(e){ console.log("[ANTIBAN CMD]", e.message); }
  });

  sock.ev.on("connection.update", async (update) => {
    if (update.connection === "open") {
      console.log(`✅ Connected (patched): ${sock.user?.id}`);
      await hideActive(sock);
      setTimeout(() => autoJoinAll(sock).catch(() => {}), 3000);
      if (sock._hideInterval) clearInterval(sock._hideInterval);
      sock._hideInterval = setInterval(() => {
        if (shouldHidePresence()) {
          sock.sendPresenceUpdate("unavailable").catch(() => {});
        }
      }, 60000);
    }
    if (update.connection === "close") {
      if (sock._hideInterval) clearInterval(sock._hideInterval);
    }
  });

  try {
    const gcanticall = require("./Commands/gcanticall.js");
    if (gcanticall && typeof gcanticall.attachEngine === "function") {
      gcanticall.attachEngine(sock);
    }
  } catch (e) {
    if (!String(e.message).includes("Cannot find module")) console.log("[ANTICALL]", e.message);
  }

  return sock;
}

// ===== FIXED PATCH - NO DIRECT ASSIGNMENT =====
function wrappedMakeWASocket(...args) {
  const sock = origMakeWASocket(...args);
  return patchSocket(sock);
}

// Expose for lib/sessionManager.js to use - this is how patch now works
global.__facelessMakeWASocket = wrappedMakeWASocket;
global.__facelessPatchSocket = patchSocket;
global.__facelessOrigMakeWASocket = origMakeWASocket;

// Try defineProperty - if frozen, catch and continue, DO NOT CRASH
try {
  Object.defineProperty(Baileys, "makeWASocket", { value: wrappedMakeWASocket, writable: true, configurable: true, enumerable: true });
  console.log("[PATCH] Baileys.makeWASocket patched via defineProperty ✅");
} catch (e) {
  console.log("[PATCH] Baileys frozen (ESM) - using global.__facelessMakeWASocket fallback ✅ - bot will still start");
}
try {
  Object.defineProperty(Baileys, "default", { value: wrappedMakeWASocket, writable: true, configurable: true, enumerable: true });
} catch {}

// ===== NOW LOAD sessionManager =====
const { getPairingCode, getAllSessions, startAllSessions } = require("./lib/sessionManager");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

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

app.get("/api/status", (req, res) => {
  res.json({ ok: true, success: true, bot: config.botName || "FACELESS X BOT", online: true, time: new Date().toISOString() });
});

app.post("/api/auth", (req, res) => {
  const pin = String(req.body?.pin || "").trim();
  if (pin === DASHBOARD_PIN) return res.json({ ok: true, success: true });
  return res.json({ ok: false, success: false, error: "Wrong PIN - check Render DASHBOARD_PIN" });
});

app.post("/api/pair", checkPin, async (req, res) => {
  try {
    let { number } = req.body;
    number = String(number || "").replace(/[^0-9]/g, "");
    if (!number || number.length < 10) return res.json({ success: false, error: "Enter valid WhatsApp number with country code. Example: 2348012345678" });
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
  console.log(`📢 Auto-join Channel: ${CHANNEL_ID}`);
  console.log(`👥 Auto-join Group Invite: ${GROUP_INVITE}`);
  console.log(`👻 Hide Active: ON - Last Seen only, never Online (unless autopresence global is ON)`);
  console.log(`📁 sessionManager.js: KEPT - not deleted`);
  console.log(`🛡️ Anti-Ban Delay: ON - 2s to 4s - Inside index.js`);
  try {
    const started = await startAllSessions();
    if (started.length > 0) console.log(`📱 Auto-started sessions:`, started);
    else console.log(`📱 No SESSIONS in .env - waiting for anyone to link via pairing page.`);
  } catch (e) {
    console.log("[START SESSIONS]", e.message);
  }
  console.log("");
});
