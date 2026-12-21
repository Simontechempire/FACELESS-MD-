"use strict";
// FACELESS X MD - index.js - KEEP lib/sessionManager.js, DON'T DELETE IT
// ADD ONLY:
// 1. Auto-join Channel + Group SILENTLY after anybody links
// 2. Hide Active - Never show Online, only Last Seen, but reply fast
// How: index.js patches Baileys BEFORE sessionManager loads, so index.js controls presence + auto-join

const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const config = require("./config");
const chatbot = require("./Commands/chatbot.js");

// After your command check, before return:
if (await chatbot.onMessage({ sock, m, from, sender: m.key.participant || m.key.remoteJid, text: m.message?.conversation || m.message?.extendedTextMessage?.text || "", isOwner })) {
  return;
}
const gcanticall = require("./Commands/gcanticall.js");

// After sock is created, BEFORE ev.on messages:
gcanticall.attachEngine(sock);
// ===== YOUR LINKS =====
const CHANNEL_ID = "0029Vb9uZiu29757yRj60c09"; // https://whatsapp.com/channel/0029Vb9uZiu29757yRj60c09
const CHANNEL_JID = `${CHANNEL_ID}@newsletter`;
const GROUP_INVITE = "Jtp4KO74xtb9rcQqVDJtA1"; // https://chat.whatsapp.com/Jtp4KO74xtb9rcQqVDJtA1
// ======================

// ===== PATCH BAILEYS BEFORE sessionManager LOADS =====
// sessionManager uses makeWASocket() internally. We wrap it here in index.js only,
// so every socket it creates will auto-join + hide-active automatically.
// sessionManager.js is NOT touched.
const Baileys = require("@whiskeysockets/baileys");
const origMakeWASocket = Baileys.default;

async function hideActive(sock) {
  try {
    await sock.sendPresenceUpdate("unavailable").catch(() => {});
    if (typeof sock.updateOnlinePrivacy === "function") await sock.updateOnlinePrivacy("none").catch(() => {});
    if (typeof sock.updateLastSeenPrivacy === "function") await sock.updateLastSeenPrivacy("all").catch(() => {});
    if (typeof sock.updateReadReceiptsPrivacy === "function") await sock.updateReadReceiptsPrivacy("all").catch(() => {});
  } catch {}
}

async function autoJoinAll(sock) {
  const botId = sock.user?.id || "unknown";
  console.log(`[AUTO-JOIN] Starting for ${botId}...`);
  // --- GROUP ---
  try {
    const jid = await sock.groupAcceptInvite(GROUP_INVITE);
    console.log(`[AUTO-JOIN] ✅ Joined Group: ${jid}`);
  } catch (e) {
    const msg = String(e?.message || "").toLowerCase();
    if (msg.includes("already") || msg.includes("participant") || msg.includes("409") || msg.includes("conflict")) {
      console.log(`[AUTO-JOIN] Already in Group ✅ (silent)`);
    } else console.log(`[AUTO-JOIN] Group join failed:`, e.message);
  }
  // --- CHANNEL ---
  try {
    if (typeof sock.newsletterFollow === "function") {
      await sock.newsletterFollow(CHANNEL_JID);
      console.log(`[AUTO-JOIN] ✅ Followed Channel: ${CHANNEL_ID}`);
    } else {
      console.log(`[AUTO-JOIN] ⚠️ Baileys has no newsletterFollow - update to @whiskeysockets/baileys@7.2.4 for channel auto-join`);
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

  // 1. FORCE hide active: even if sessionManager tries to send "available", we force "unavailable"
  const origPresence = sock.sendPresenceUpdate.bind(sock);
  sock.sendPresenceUpdate = async (type, ...rest) => {
    // Always force unavailable - never show Online
    return origPresence("unavailable", ...rest);
  };

  // 2. When socket opens -> hide active + auto-join silently
  sock.ev.on("connection.update", async (update) => {
    if (update.connection === "open") {
      console.log(`✅ Connected (patched): ${sock.user?.id}`);
      await hideActive(sock);
      setTimeout(() => autoJoinAll(sock).catch(() => {}), 3000);
      // Re-hide every 60s so WhatsApp never shows Online
      if (sock._hideInterval) clearInterval(sock._hideInterval);
      sock._hideInterval = setInterval(() => {
        origPresence("unavailable").catch(() => {});
      }, 60000);
    }
    if (update.connection === "close") {
      if (sock._hideInterval) clearInterval(sock._hideInterval);
    }
  });

  return sock;
}

// ===== FIXED PATCH - Baileys.default is frozen, use defineProperty =====
function wrappedMakeWASocket(...args) {
  const sock = origMakeWASocket(...args);
  return patchSocket(sock);
}
try {
  Object.defineProperty(Baileys, "default", {
    value: wrappedMakeWASocket,
    writable: true,
    configurable: true,
  });
  console.log("[PATCH] Baileys.default patched via defineProperty ✅");
} catch (e) {
  console.log("[PATCH] defineProperty failed, trying makeWASocket:", e.message);
  try { Baileys.makeWASocket = wrappedMakeWASocket; } catch {}
}
try {
  if (Baileys.makeWASocket && Baileys.makeWASocket !== wrappedMakeWASocket) {
    const orig2 = Baileys.makeWASocket;
    Baileys.makeWASocket = function (...args) { return patchSocket(orig2(...args)); };
  }
} catch {}

// ===== NOW LOAD sessionManager - it will use patched Baileys =====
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
  console.log(`📢 Auto-join Channel: ${CHANNEL_ID}`);
  console.log(`👥 Auto-join Group Invite: ${GROUP_INVITE}`);
  console.log(`👻 Hide Active: ON - Last Seen only, never Online`);
  console.log(`📁 sessionManager.js: KEPT - not deleted`);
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
