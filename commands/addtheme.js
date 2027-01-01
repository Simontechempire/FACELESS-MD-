"use strict";

// Commands/addtheme.js
// FACELESS X MD
// REAL WHATSAPP SHARED GROUP CHAT THEME
// Changes wallpaper + bubble colours.
// Does NOT change group icon or profile picture.
// Group admin + bot admin required.

const THEMES = {
    default: { colorScheme: "Default", light: "#E8F0FF", dark: "#18243B" },
    blue: { colorScheme: "Default-Blue@Minimal", light: "#DCEBFF", dark: "#142C50" },
    emerald: { colorScheme: "Emerald@Minimal", light: "#D9F5E3", dark: "#123D25" },
    green: { colorScheme: "WhatsApp-Green", light: "#D9F5DF", dark: "#123D20" },
    pink: { colorScheme: "Pink@Minimal", light: "#FFE0EC", dark: "#491B32" },
    red: { colorScheme: "Red@Minimal", light: "#FFE0E0", dark: "#481717" },
    "royal-blue": { colorScheme: "Royal-Blue", light: "#DCE7FF", dark: "#17264B" },
    royalblue: { colorScheme: "Royal-Blue", light: "#DCE7FF", dark: "#17264B" },
    purple: { colorScheme: "Tyrian-Purple", light: "#F0DFFF", dark: "#351641" },
    tyrian: { colorScheme: "Tyrian-Purple", light: "#F0DFFF", dark: "#351641" },
    "tonal-blue": { colorScheme: "Default-Blue@Tonal", light: "#DCEBFF", dark: "#142C50" },
    "tonal-emerald": { colorScheme: "Emerald@Tonal", light: "#D9F5E3", dark: "#123D25" },
    "tonal-pink": { colorScheme: "Pink@Tonal", light: "#FFE0EC", dark: "#491B32" },
    "tonal-red": { colorScheme: "Red@Tonal", light: "#FFE0E0", dark: "#481717" },
    "tonal-purple": { colorScheme: "Tyrian-Purple@Tonal", light: "#F0DFFF", dark: "#351641" },
    "tonal-green": { colorScheme: "WhatsApp-Green@Tonal", light: "#D9F5DF", dark: "#123D20" },
    sunset: { colorScheme: "Sunset-Orange", light: "#FFE5D1", dark: "#482313" },
    orange: { colorScheme: "Sunset-Orange", light: "#FFE5D1", dark: "#482313" },
    cream: { colorScheme: "Cream", light: "#F5EBD6", dark: "#352B1E" },
    lemon: { colorScheme: "Lemon", light: "#F7F4C5", dark: "#383512" },
    lime: { colorScheme: "Lime", light: "#E8F5C9", dark: "#273A12" },
    teal: { colorScheme: "Merino-Teal", light: "#D5F0ED", dark: "#123B3A" },
    brown: { colorScheme: "Brown", light: "#F0DFCD", dark: "#382419" },
    charcoal: { colorScheme: "Charcoal-Green", light: "#DCE8DD", dark: "#17251C" },
    indigo: { colorScheme: "Pearl-Indigo", light: "#E0E2FF", dark: "#20234C" },
    yellow: { colorScheme: "Warm-Yellow", light: "#FFF0BD", dark: "#423313" }
};

// ===== FIX: SAME LID-SAFE HELPERS AS GHOSTTAG =====
function digits(v) { return String(v || "").split(":")[0].replace(/\D/g, ""); }
function getAllParticipantIds(p) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(p.id); add(p.lid); add(p.phoneNumber); add(p.jid); add(p.pn);
  if (p.id) add(String(p.id).split(":")[0].split("@")[0]);
  if (p.lid) add(String(p.lid).split(":")[0].split("@")[0]);
  return ids;
}
function getAllSenderIds(m, sender) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sender); add(m?.sender); add(m?.key?.participant); add(m?.key?.participantAlt); add(m?.key?.remoteJidAlt);
  if (m?.key?.participant) add(String(m.key.participant).split(":")[0].split("@")[0]);
  return ids;
}
function getAllBotIds(sock) {
  const ids = new Set();
  const add = (v) => { const d = digits(v); if (d) ids.add(d); };
  add(sock?.user?.id); add(sock?.user?.lid); add(sock?.user?.pn); add(sock?.user?.jid);
  if (sock?.user?.id) add(String(sock.user.id).split(":")[0].split("@")[0]);
  if (sock?.user?.lid) add(String(sock.user.lid).split(":")[0].split("@")[0]);
  return ids;
}
function isAdmin(participant) {
    return participant?.admin === "admin" || participant?.admin === "superadmin";
}

// ===== YOUR METHOD - sendMessage with chatTheme =====
async function setGroupTheme(sock, jid, theme) {
    if (typeof sock.sendMessage !== "function") throw new Error("Baileys sendMessage is unavailable.");
    return await sock.sendMessage(jid, {
        chatTheme: {
            colorScheme: theme.colorScheme,
            wallpaper: { type: "solid", color: { light: theme.light, dark: theme.dark }, doodle: true }
        }
    });
}
async function resetGroupTheme(sock, jid) {
    return await sock.sendMessage(jid, { chatTheme: false });
}

module.exports = {
    name: "addtheme",
    aliases: ["settheme", "grouptheme", "theme", "sharedtheme", "resettheme"],
    desc: "Change shared WhatsApp group wallpaper and bubble colours.",
    category: "Group",
    ownerOnly: false,
    adminOnly: true,
    execute: async (a, b, c) => {
        let sock, m, args, from, reply, sender, isOwner, config;
        if (a?.sock) {
            ({ sock, m, args = [], from, reply, sender, isOwner, config } = a);
        } else {
            sock = a; m = b;
            const ctx = c || {};
            args = ctx.args || []; from = ctx.from || m?.key?.remoteJid; reply = ctx.reply;
            sender = ctx.sender || m?.sender; isOwner = ctx.isOwner; config = ctx.config;
        }
        if (!sock || !m || !from) throw new Error("Missing command context.");
        if (!reply) reply = async (text) => sock.sendMessage(from, { text }, { quoted: m });
        if (!from.endsWith("@g.us")) {
            return reply("❌ *GROUP ONLY*\n\nUse this command inside a WhatsApp group.\n\nExample: .addtheme emerald");
        }

        let metadata;
        try { metadata = await sock.groupMetadata(from); }
        catch (error) { console.error("[ADDTHEME METADATA]", error); return reply("❌ Unable to retrieve group information."); }

        // ===== FIX: ADMIN CHECK - LID SAFE + LOADER FLAGS =====
        // 1. If loader already say bot is admin, trust am - no need to re-check
        // 2. If loader say sender is admin, trust am
        // 3. Else check metadata with ALL IDs (id + lid + phone)
        const senderIds = getAllSenderIds(m, sender);
        const botIds = getAllBotIds(sock);

        let senderIsAdmin = false;
        let botIsAdmin = false;

        // Trust loader flags first - this fixes most "bot is not admin" false errors
        if (m?.isAdmin === true) senderIsAdmin = true;
        if (m?.isBotAdmin === true) botIsAdmin = true;
        if (m?.isGroupAdmin === true) senderIsAdmin = true;
        if (m?.key?.fromMe) senderIsAdmin = true;

        // Check metadata with LID-safe comparison
        for (const p of metadata.participants || []) {
            if (!isAdmin(p)) continue;
            const pIds = getAllParticipantIds(p);
            for (const id of senderIds) if (pIds.has(id)) senderIsAdmin = true;
            for (const id of botIds) if (id && pIds.has(id)) botIsAdmin = true;
            // Also check raw JID match as last resort
            if (p.id && sock?.user?.id && String(p.id).split(":")[0] === String(sock.user.id).split(":")[0]) botIsAdmin = true;
            if (p.id && sock?.user?.lid && String(p.id).split(":")[0] === String(sock.user.lid).split(":")[0]) botIsAdmin = true;
        }

        // Owner can always use, even if not admin
        const isOwnerCheck = m?.isOwner || m?.key?.fromMe || isOwner;
        if (!isOwnerCheck && !senderIsAdmin) {
            return reply("❌ *ADMIN ONLY*\n\nOnly group admins can change the group theme.");
        }

        // ===== FIX: If bot not found in metadata at all, metadata don old - refresh once and try again =====
        if (!botIsAdmin) {
            console.log("[ADDTHEME BOT NOT FOUND] botIds:", [...botIds], "participants:", (metadata.participants || []).map(p => p.id + ":" + p.admin));
            // Try one more time with fresh metadata - sometimes Baileys cache old
            try {
                const fresh = await sock.groupMetadata(from);
                for (const p of fresh?.participants || []) {
                    if (!isAdmin(p)) continue;
                    const pIds = getAllParticipantIds(p);
                    for (const id of botIds) if (id && pIds.has(id)) botIsAdmin = true;
                }
                if (botIsAdmin) metadata = fresh;
            } catch {}
        }

        if (!botIsAdmin) {
            return reply("❌ *BOT IS NOT ADMIN*\n\nPromote FACELESS X MD to group admin first.\n\nIf bot IS admin already, remove bot and re-add am, then try again - WhatsApp LID cache fit cause this.");
        }

        const input = args.join(" ").trim().toLowerCase().split(/\s+/)[0] || "";
        const groupName = metadata.subject || "This Group";

        if (!input) {
            return reply(
                "🎨 *FACELESS X MD - GROUP THEMES*\n\n" +
                "*AVAILABLE THEMES*\n\n🟦 blue\n💚 emerald\n🟢 green\n🌸 pink\n❤️ red\n💜 purple\n👑 royal-blue\n🌅 sunset\n🟡 orange\n🤍 cream\n🍋 lemon\n💚 lime\n🩵 teal\n🤎 brown\n⚫ charcoal\n🔵 indigo\n💛 yellow\n\n*TONAL THEMES*\ntonal-blue\ntonal-emerald\ntonal-pink\ntonal-red\ntonal-purple\ntonal-green\n\n*EXAMPLE*\n.addtheme emerald\n\n*RESET*\n.resettheme\n\n🏢 FACELESS TECH"
            );
        }

        try {
            if (input === "reset" || input === "resettheme") {
                await reply("⏳ *RESETTING GROUP THEME...*");
                await resetGroupTheme(sock, from);
                return reply("✅ *GROUP THEME RESET REQUEST SENT*\n\n" + `Group: ${groupName}\n\n` + "The shared theme has been reset to WhatsApp default.\nGroup icon remains unchanged.\n\n🏢 FACELESS TECH");
            }
            const theme = THEMES[input];
            if (!theme) return reply(`❌ Unknown theme: ${input}\n\nType .addtheme to see available themes.`);
            await reply("⏳ *CHANGING GROUP THEME...*\n\n" + `Group: ${groupName}\nTheme: ${input}\n\n` + "Updating shared wallpaper and bubble colours...");
            const result = await setGroupTheme(sock, from, theme);
            console.log("[FACELESS ADDTHEME]", { group: from, theme: input, messageId: result?.key?.id });
            return reply("✅ *GROUP THEME REQUEST SENT*\n\n" + `Group: ${groupName}\nTheme: ${input}\n\n` + "✔ Shared wallpaper request sent\n✔ Bubble colour request sent\n✔ Group icon unchanged\n\nWhatsApp must apply the theme on supported member devices. Successful sending does not confirm application on every device.\n\n🏢 FACELESS TECH");
        } catch (error) {
            console.error("[ADDTHEME ERROR]", error);
            return reply("❌ *FAILED TO CHANGE GROUP THEME*\n\n" + `${String(error.message || error).slice(0, 350)}\n\n` + "Check your Baileys version and WhatsApp support.");
        }
    }
};
