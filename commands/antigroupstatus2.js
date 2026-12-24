const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "database");

function digits(v) {
    return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getFile(botId) {
    return path.join(DIR, `antigroupstatus2_${digits(botId)}.json`);
}

function load(botId) {
    try {
        const file = getFile(botId);
        if (!fs.existsSync(file)) return {};
        return JSON.parse(fs.readFileSync(file, "utf8"));
    } catch { return {}; }
}

function save(botId, data) {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(getFile(botId), JSON.stringify(data, null, 2));
}

function fmt(msg) {
    return `╭─❏ 𖥂𖥂「 ANTIGROUPSTATUS 2 」𖥂𖥂
│ ${msg}
╰───────────────
> ©𖥂𝐏𝐨𝐰𝐞𝐫𝐞𝐝 𝐁𝐲 𝐅𝐚𝐜𝐞𝐥𝐞𝐬𝐬𖥂`;
}

const validModes = ["off", "warn", "kick", "delete", "warnkick", "deletewarn"];

function resolveBotId(sock, extra = {}) {
    return (
        digits(sock?.sessionBotId) ||
        digits(extra.botId) ||
        digits(extra.number) ||
        digits(extra.config?.botId) ||
        digits(sock?.user?.id)
    );
}

function isGroupStatusMsg(m) {
    if (!m) return false;
    if (m.isGroupStatus === true) return true;
    const msg = m.message || {};
    if (msg.groupStatusMessageV2 || msg.groupStatusMessage) return true;
    if (msg.ephemeralMessage?.message?.groupStatusMessageV2) return true;
    if (msg.viewOnceMessage?.message?.groupStatusMessageV2) return true;
    return false;
}

async function getMeta(sock, group) {
    try { return await sock.groupMetadata(group); } catch { return null; }
}

async function isGroupAdmin(sock, group, senderJid, meta = null) {
    try {
        const metadata = meta || await sock.groupMetadata(group);
        const senderNumber = digits(senderJid);
        const participant = metadata.participants.find(p =>
            p.id === senderJid ||
            p.phoneNumber === senderJid ||
            p.lid === senderJid ||
            digits(p.id) === senderNumber ||
            digits(p.phoneNumber) === senderNumber ||
            digits(p.lid) === senderNumber
        );
        return !!(participant && ["admin", "superadmin"].includes(participant.admin));
    } catch { return false; }
}

async function botIsAdmin(sock, group, meta = null) {
    return await isGroupAdmin(sock, group, sock?.user?.id, meta);
}

async function kickUser(sock, group, jid) {
    try { await sock.groupParticipantsUpdate(group, [jid], "remove"); return true; }
    catch (e) { console.log("[AGS2 KICK FAIL]", e.message); return false; }
}

// REAL DELETE - same as your old AGS engine
async function deleteStatus(sock, group, key) {
    try { await sock.sendMessage(group, { delete: key }, { groupStatus: true }); return true; }
    catch (e1) {
        try { await sock.sendMessage(group, { delete: key }); return true; }
        catch (e2) { console.log("[AGS2 DELETE FAIL]", e1.message); return false; }
    }
}

module.exports = {
    name: "antigroupstatus2",
    aliases: ["antigcstatus2", "ags2", "nogroupstatus2", "blockgcstatus2", "agsv2"],

    description: "Protect groups against unwanted Group Status updates. V2 - warn / kick / delete / whitelist.",

    execute: async ({
        sock, m, from, sender, senderJid, args, number, botId,
        isOwner, isSessionOwner, config, reply, prefix
    }) => {
        try {
            const chat = from || m?.key?.remoteJid;
            const pfx = prefix || ".";
            if (!chat?.endsWith("@g.us")) return reply(fmt("This command is for groups only."));

            const myBotId = resolveBotId(sock, { botId, number, config });
            if (!myBotId) return reply(fmt("Bot identity unavailable."));

            const owner = !!(isOwner || isSessionOwner);
            if (!owner && !(await isGroupAdmin(sock, chat, senderJid))) {
                return reply(fmt("Only group admins or the bot owner can use this command."));
            }

            const db = load(myBotId);
            const current = db[chat]?.mode || "off";
            const sub = String(args?.[0] || "").toLowerCase();
            const sub2 = String(args?.[1] || "").toLowerCase();

            // ===== WHITELIST / EXEMPT =====
            // .ags2 allow @user / .ags2 allow 234...
            // .ags2 unallow @user
            // .ags2 allowlist
            if (sub === "allow" || sub === "exempt" || sub === "whitelist" || sub === "unallow" || sub === "unexempt") {
                const targetJid = m?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
                    || m?.message?.extendedTextMessage?.contextInfo?.participant
                    || (sub2 ? `${digits(sub2)}@s.whatsapp.net` : null);
                if (sub === "allowlist" || sub === "whitelist" && !sub2) {
                    const list = db[chat]?.allow || [];
                    if (!list.length) return reply(fmt("Allowlist is empty.\n│ No one is exempt."));
                    return reply(fmt(`Allowlist (${list.length}):\n│ ${list.map((x, i) => `${i + 1}. @${digits(x)}`).join("\n│ ")}`));
                }
                if (!targetJid) return reply(fmt(`Reply / tag a user.\n│ ${pfx}ags2 allow @user\n│ ${pfx}ags2 unallow @user`));
                if (!db[chat]) db[chat] = { mode: "off", enabled: false, allow: [], warns: {} };
                if (!db[chat].allow) db[chat].allow = [];
                const num = digits(targetJid);
                if (sub === "allow" || sub === "exempt" || sub === "whitelist") {
                    if (db[chat].allow.includes(targetJid) || db[chat].allow.some(x => digits(x) === num)) return reply(fmt(`@${num} is already exempt 𖥂`));
                    db[chat].allow.push(targetJid);
                    save(myBotId, db);
                    return reply(fmt(`@${num} added to Allowlist 𖥂\n│ Their status will NOT be deleted.`));
                } else {
                    db[chat].allow = db[chat].allow.filter(x => digits(x) !== num);
                    save(myBotId, db);
                    return reply(fmt(`@${num} removed from Allowlist 𖥂`));
                }
            }

            // .ags2 resetwarns
            if (sub === "resetwarns" || sub === "reset") {
                if (db[chat]) db[chat].warns = {};
                save(myBotId, db);
                return reply(fmt("All warns cleared 𖥂"));
            }

            // .ags2 warns
            if (sub === "warns") {
                const warns = db[chat]?.warns || {};
                const entries = Object.entries(warns).filter(([_, v]) => v > 0);
                if (!entries.length) return reply(fmt("No warns yet 𖥂"));
                return reply(fmt(`Warns:\n│ ${entries.map(([k, v]) => `@${digits(k)} : ${v}/3`).join("\n│ ")}`));
            }

            const normalised =
                ["on", "enable", "enabled", "activate", "true", "1", "yes"].includes(sub) ? "delete"
                : ["disable", "disabled", "deactivate", "false", "0", "no", "stop"].includes(sub) ? "off"
                : sub;

            if (!normalised) {
                const modeLabel = {
                    warn: "WARN 𖥂", kick: "KICK 𖥂", delete: "DELETE 𖥂",
                    warnkick: "WARN + KICK 𖥂", deletewarn: "DELETE + WARN 𖥂",
                    off: "OFF 𖥂"
                }[current] || "OFF 𖥂";
                return reply(fmt(
                    `Status: *${modeLabel}*\n│ Allowlist: *${(db[chat]?.allow || []).length}*\n│\n│ Usage:\n│ *${pfx}ags2 on*\n│ *${pfx}ags2 delete*\n│ *${pfx}ags2 warn*\n│ *${pfx}ags2 kick*\n│ *${pfx}ags2 warnkick* - warn 3x then kick\n│ *${pfx}ags2 deletewarn* - delete + warn\n│ *${pfx}ags2 off*\n│ *${pfx}ags2 status*\n│ *${pfx}ags2 warns*\n│ *${pfx}ags2 allow @user*\n│ *${pfx}ags2 unallow @user*\n│ *${pfx}ags2 allowlist*\n│\n│ DELETE: Delete only.\n│ WARN: Warn only (3 warns = kick).\n│ KICK: Delete + Kick.\n│ WARNKICK: Warn, 3rd warn = kick.\n│ DELETEWARN: Delete + Warn.\n│ OFF: Disable protection.`
                ));
            }

            if (normalised === "status") {
                return reply(fmt(`Current mode: *${current.toUpperCase()}*\n│ Allowlist: *${(db[chat]?.allow || []).length}* users\n│ Warns: *${Object.keys(db[chat]?.warns || {}).length}* users`));
            }

            if (!validModes.includes(normalised)) {
                return reply(fmt(`Invalid option: *${sub}*\n│ Use: on, delete, warn, kick, warnkick, deletewarn, or off.`));
            }

            if (current === normalised) return reply(fmt(`AntiGroupStatus2 is already *${normalised.toUpperCase()}*.`));

            db[chat] = { ...(db[chat] || {}), mode: normalised, enabled: normalised !== "off", allow: db[chat]?.allow || [], warns: db[chat]?.warns || {} };
            save(myBotId, db);

            const descriptions = {
                off: "AntiGroupStatus2 DISABLED ❌\n│ Group protection is off.",
                delete: "AntiGroupStatus2 DELETE 🗑️\n│ Delete-only mode selected.",
                warn: "AntiGroupStatus2 WARN ⚠️\n│ Warning mode selected. 3 warns = kick.",
                kick: "AntiGroupStatus2 KICK 🚫\n│ Kick mode selected. Status deleted + user kicked.",
                warnkick: "AntiGroupStatus2 WARN + KICK ⚠️🚫\n│ Warn mode. 3rd warn = kick.",
                deletewarn: "AntiGroupStatus2 DELETE + WARN 🗑️⚠️\n│ Status deleted + user warned."
            };
            return reply(fmt(descriptions[normalised]));
        } catch (error) {
            console.error("[AGS2 COMMAND]", error);
            return reply(fmt("Command failed. Check the bot logs."));
        }
    },

    // ===== REAL ENGINE - runs on every message via sessionManager onMessage =====
    // Same place as your old handleAntiGroupStatus, but now inside the command file
    onMessage: async ({ sock, m, from }) => {
        try {
            if (!m || !m.message) return;
            if (!String(from || "").endsWith("@g.us")) return;
            if (!isGroupStatusMsg(m)) return;

            const myBotId = resolveBotId(sock, {});
            if (!myBotId) return;
            const db = load(myBotId);
            const cfg = db[from];
            if (!cfg || !cfg.enabled || cfg.mode === "off") return;

            const senderJid = m.key?.participant || m.key?.remoteJid;
            if (!senderJid) return;

            // Never touch bot's own status
            if (digits(senderJid) === digits(sock?.user?.id)) return;

            const meta = await getMeta(sock, from);
            // Exempt: group admins + allowlist
            if (await isGroupAdmin(sock, from, senderJid, meta)) return;
            if ((cfg.allow || []).some(x => digits(x) === digits(senderJid))) return;

            // Bot must be admin to delete / kick for everyone
            if (!(await botIsAdmin(sock, from, meta))) return;

            const mode = cfg.mode;
            const senderNum = digits(senderJid);

            // 1. WARN ONLY - no delete
            if (mode === "warn") {
                if (!cfg.warns) cfg.warns = {};
                cfg.warns[senderJid] = (cfg.warns[senderJid] || 0) + 1;
                const count = cfg.warns[senderJid];
                save(myBotId, db);
                if (count >= 3) {
                    await kickUser(sock, from, senderJid);
                    cfg.warns[senderJid] = 0; save(myBotId, db);
                    await sock.sendMessage(from, { text: fmt(`@${senderNum} kicked after 3 warns 𖥂\n│ Group status is not allowed here.`) }, { quoted: m }).catch(() => {});
                } else {
                    await sock.sendMessage(from, { text: fmt(`⚠️ @${senderNum} Warn ${count}/3 𖥂\n│ Do not post group status here.`) }, { quoted: m }).catch(() => {});
                }
                return;
            }

            // 2. DELETE FIRST for delete / kick / warnkick / deletewarn
            const deleted = await deleteStatus(sock, from, m.key);
            if (!deleted) return;

            // 3. KICK - delete + kick
            if (mode === "kick") {
                await kickUser(sock, from, senderJid);
                await sock.sendMessage(from, { text: fmt(`🚫 @${senderNum} kicked 𖥂\n│ Group status deleted.`) }).catch(() => {});
                return;
            }

            // 4. WARNKICK - delete + warn, 3rd = kick
            if (mode === "warnkick" || mode === "deletewarn") {
                if (!cfg.warns) cfg.warns = {};
                cfg.warns[senderJid] = (cfg.warns[senderJid] || 0) + 1;
                const count = cfg.warns[senderJid];
                save(myBotId, db);
                if (count >= 3) {
                    await kickUser(sock, from, senderJid);
                    cfg.warns[senderJid] = 0; save(myBotId, db);
                    await sock.sendMessage(from, { text: fmt(`🚫 @${senderNum} kicked after 3 warns 𖥂\n│ Status deleted.`) }).catch(() => {});
                } else {
                    await sock.sendMessage(from, { text: fmt(`🗑️ Status deleted + ⚠️ Warn ${count}/3 @${senderNum} 𖥂\n│ Do not post group status here.`) }).catch(() => {});
                }
                return;
            }

            // 5. DELETE ONLY - silent
            console.log(`[AGS2] Deleted status from ${senderNum} in ${from}`);
        } catch (e) { console.log("[AGS2 ENGINE]", e.message); }
    }
};
