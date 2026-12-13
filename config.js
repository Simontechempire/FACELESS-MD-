require("dotenv").config();

function cleanList(val, fallback) {
  const raw = val || fallback || "";
  return raw.split(",").map(n => String(n).replace(/[^0-9]/g, "").trim()).filter(Boolean);
}

module.exports = {
  botName: process.env.BOT_NAME || "FACELESS X MD",
  ownerName: process.env.OWNER_NAME || "Faceless",

  // ===== OWNER - ALL NAMES SAME, SO owner.js NEVER FAILS =====
  // Main Owner = you. Has power over ALL sessions.
  // User 1 pairs = User 1 is owner of HIS session (dynamic, from sock.user.id in owner.js)
  // User 2 pairs = User 2 is owner of HIS session
  // Main Owner can control any session.
  // Bot will NEVER say "you are not my owner" to session owner.
  mainOwner: cleanList(process.env.MAIN_OWNER, process.env.OWNER_NUMBER || "234807156915"),
  ownerNumber: cleanList(process.env.OWNER_NUMBER, process.env.MAIN_OWNER || "234807156915"),
  owner: cleanList(process.env.OWNER_NUMBER, process.env.MAIN_OWNER || "234807156915"), // <-- FIX: owner.js uses this
  sudo: cleanList(process.env.SUDO_NUMBERS, ""),

  // ===== BANNED USERS =====
  // Main Owner bans with .ban - cannot use ANY session
  bannedNumbers: cleanList(process.env.BANNED_NUMBERS, ""),

  prefix: process.env.PREFIX || ".",
  sessionDir: process.env.SESSION_DIR || "./sessions",
  port: parseInt(process.env.PORT) || 3000,
  profilePic: process.env.PROFILE_PIC || "https://i.postimg.cc/XvfKDpCV/file-00000000f0a081f4b2317f3292ed0b18.png",
  channelInvite: process.env.CHANNEL_INVITE || "0029Vb9WJqQA89MqERzbHG0n",
  groqApiKey: process.env.GROQ_API_KEY || "",
  openaiApiKey: process.env.OPENAI_API_KEY || "",

  // mode: "public" = everyone can use, "private" / "self" = only owner + sudo
  mode: (process.env.MODE || "public").toLowerCase(),
  react: {
    wait: "⏳",
    done: "✅"
  }
}
