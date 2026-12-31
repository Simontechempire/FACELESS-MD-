
"use strict";

// Commands/antigcbug.js
// FACELESS X MD - GROUP ANTI-BUG MODERATION
//
// .antigcbug on
// .antigcbug off
// .antigcbug status

const fs = require("fs");
const path = require("path");

const FILE = path.join(__dirname, "..", "database", "antigcbug.json");

const LIMITS = {
    messageBytes: 60000,
    textLength: 4000,
    mentions: 20,
    newlines: 400,
    emojis: 150,
    vcardLength: 5000
};

function loadDB() {
    try {
        const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
        return data && typeof data === "object" ? data : {};
    } catch {
        return {};
    }
}

function saveDB(data) {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

function unwrapMessage(message) {
    let current = message;
    let depth = 0;

    while (current && depth < 5) {
        depth++;

        const next =
            current.ephemeralMessage?.message ||
            current.viewOnceMessage?.message ||
            current.viewOnceMessageV2?.message ||
            current.documentWithCaptionMessage?.message;

        if (!next) break;
        current = next;
    }

    return current || {};
}

function getText(message) {
    return String(
        message.conversation ||
        message.extendedTextMessage?.text ||
        message.imageMessage?.caption ||
        message.videoMessage?.caption ||
        message.documentMessage?.caption ||
        message.buttonsMessage?.contentText ||
        message.listMessage?.description ||
        message.contactMessage?.displayName ||
        message.locationMessage?.comment ||
        message.pollCreationMessage?.name ||
        ""
    );
}

function detectBug(message) {
    if (!message || typeof message !== "object") return null;

    const inner = unwrapMessage(message);
    const type = Object.keys(inner)[0] || "";
    const content = getText(inner);

    let serialized;

    try {
        serialized = JSON.stringify(message);
    } catch {
        return "INVALID MESSAGE STRUCTURE";
    }

    const bytes = Buffer.byteLength(serialized, "utf8");

    if (bytes > LIMITS.messageBytes) {
        return `OVERSIZED MESSAGE (${bytes} bytes)`;
    }

    if (content.length > LIMITS.textLength) {
        return `OVERSIZED TEXT (${content.length} characters)`;
    }

    const context =
        inner.extendedTextMessage?.contextInfo ||
        inner.imageMessage?.contextInfo ||
        inner.videoMessage?.contextInfo ||
        inner.documentMessage?.contextInfo ||
        {};

    const mentions = Array.isArray(context.mentionedJid)
        ? context.mentionedJid.length
        : 0;

    if (mentions > LIMITS.mentions) {
        return `EXCESSIVE MENTIONS (${mentions})`;
    }

    if ((content.match(/\n/g) || []).length > LIMITS.newlines) {
        return "EXCESSIVE NEWLINES";
    }

    if ((content.match(/[\u{1F000}-\u{1FAFF}]/gu) || []).length > LIMITS.emojis) {
        return "EXCESSIVE EMOJIS";
    }

    if (/(.)\1{300,}/u.test(content)) {
        return "EXCESSIVE REPEATED CHARACTERS";
    }

    if (/[\u200B\u200C\u200D\uFEFF]{80,}/u.test(content)) {
        return "EXCESSIVE INVISIBLE CHARACTERS";
    }

    if (type === "contactMessage") {
        const vcard = inner.contactMessage?.vcard || "";

        if (vcard.length > LIMITS.vcardLength) {
            return "OVERSIZED CONTACT CARD";
        }

        if ((vcard.match(/BEGIN:VCARD/g) || []).length > 5) {
            return "EXCESSIVE VCARD ENTRIES";
        }
    }

    if (type === "contactsArrayMessage") {
        const contacts = inner.contactsArrayMessage?.contacts || [];

        if (contacts.length > 10) {
            return "EXCESSIVE CONTACT ARRAY";
        }
    }

    if (type === "locationMessage" || type === "liveLocationMessage") {
        const location =
            inner.locationMessage ||
            inner.liveLocationMessage ||
            {};

        if (String(location.comment || "").length > 1000) {
            return "OVERSIZED LOCATION COMMENT";
        }

        const lat = Number(location.degreesLatitude);
        const lon = Number(location.degreesLongitude);

        if (
            (Number.isFinite(lat) && Math.abs(lat) > 90) ||
            (Number.isFinite(lon) && Math.abs(lon) > 180)
        ) {
            return "INVALID LOCATION COORDINATES";
        }
    }

    if (type === "documentMessage") {
        const filename = String(inner.documentMessage?.fileName || "");

        if (filename.length > 200) {
            return "OVERSIZED DOCUMENT FILENAME";
        }
    }

    if (type === "pollCreationMessage") {
        const options = inner.pollCreationMessage?.options || [];

        if (options.length > 12) {
            return "EXCESSIVE POLL OPTIONS";
        }
    }

    if (type === "buttonsMessage") {
        const buttons = inner.buttonsMessage?.buttons || [];

        if (buttons.length > 10) {
            return "EXCESSIVE BUTTONS";
        }
    }

    if (type === "listMessage") {
        const sections = inner.listMessage?.sections || [];

        if (sections.length > 10) {
            return "EXCESSIVE LIST SECTIONS";
        }
    }

    return null;
}

function isAdmin(participant) {
    return (
        participant?.admin === "admin" ||
        participant?.admin === "superadmin"
    );
}

function findParticipant(participants, jid) {
    if (!jid) return null;

    // Prefer exact JID/LID matches over digit-only comparisons.
    return participants.find(p =>
        p.id === jid || p.lid === jid
    ) || participants.find(p =>
        digits(p.id) === digits(jid) &&
        digits(jid).length > 5
    ) || null;
}

function digits(value) {
    return String(value || "")
        .split(":")[0]
        .replace(/\D/g, "");
}

async function getGroupStatus(sock, group, attacker) {
    const metadata = await sock.groupMetadata(group);
    const participants = metadata.participants || [];

    const sender = findParticipant(participants, attacker);
    const bot = findParticipant(participants, sock.user?.id);

    return {
        senderAdmin: isAdmin(sender),
        botAdmin: isAdmin(bot)
    };
}

module.exports = {
    name: "gcbugantibug",
    aliases: ["gcantibug],
    desc: "Group suspicious-message protection",
    category: "Group",
    ownerOnly: false,

    onMessage: async ({ sock, m, from, sender }) => {
        try {
            if (!from?.endsWith("@g.us")) return;
            if (!m?.message || m?.key?.fromMe) return;

            if (loadDB()[from] !== true) return;

            const bug = detectBug(m.message);
            if (!bug) return;

            const attacker =
                sender ||
                m.key.participant ||
                m.key.remoteJid;

            if (!attacker) return;

            const status = await getGroupStatus(
                sock,
                from,
                attacker
            ).catch(error => {
                console.log("[ANTIGCBUG METADATA]", error.message);
                return null;
            });

            if (!status) return;

            // Never automatically remove group administrators.
            if (status.senderAdmin) {
                console.log(
                    `[ANTIGCBUG] Admin message flagged: ${bug}`
                );

                await sock.sendMessage(from, {
                    text:
                        `🛡️ *ANTIGCBUG WARNING*\n\n` +
                        `Detection: ${bug}\n` +
                        `An administrator sent a suspicious message.\n` +
                        `Automatic removal skipped.`
                }).catch(() => {});

                return;
            }

            console.log(
                `[ANTIGCBUG] ${bug} | ${attacker} | ${from}`
            );

            // Attempt message deletion.
            let deleted = false;

            try {
                await sock.sendMessage(from, {
                    delete: m.key
                });

                deleted = true;
            } catch (error) {
                console.log(
                    "[ANTIGCBUG DELETE]",
                    error.message
                );
            }

            // Attempt removal only if bot is an admin.
            let removed = false;

            if (status.botAdmin) {
                try {
                    await sock.groupParticipantsUpdate(
                        from,
                        [attacker],
                        "remove"
                    );

                    removed = true;
                } catch (error) {
                    console.log(
                        "[ANTIGCBUG REMOVE]",
                        error.message
                    );
                }
            }

            await sock.sendMessage(from, {
                text:
                    `🛡️ *FACELESS ANTI-GCBUG*\n\n` +
                    `⚠️ Suspicious message detected.\n` +
                    `Detection: ${bug}\n` +
                    `Sender: @${digits(attacker)}\n\n` +
                    `Message deletion: ${deleted ? "Attempted successfully" : "Failed"}\n` +
                    `Member removal: ${
                        removed
                            ? "Attempted successfully"
                            : status.botAdmin
                                ? "Failed"
                                : "Bot is not an administrator"
                    }\n\n` +
                    `_This is message-level moderation, not guaranteed crash protection._`,
                mentions: [attacker]
            }).catch(() => {});

        } catch (error) {
            console.error("[ANTIGCBUG ERROR]", error);
        }
    },

    execute: async (a, b, c) => {
        let sock, m, args, from, sender;
        let isOwner, config, reply;

        if (a && a.sock) {
            ({
                sock,
                m,
                args = [],
                from,
                sender,
                isOwner,
                config,
                reply
            } = a);
        } else {
            sock = a;
            m = b;

            const ctx = c || {};

            args = ctx.args || [];
            from = ctx.from || m?.key?.remoteJid;
            sender = ctx.sender || m?.sender;
            isOwner = ctx.isOwner;
            config = ctx.config || {};
            reply = ctx.reply;
        }

        if (!reply) {
            reply = text =>
                sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
        }

        if (!from?.endsWith("@g.us")) {
            return reply("❌ This command only works in groups.");
        }

        let metadata;

        try {
            metadata = await sock.groupMetadata(from);
        } catch {
            return reply("❌ Could not retrieve group information.");
        }

        const participant = findParticipant(
            metadata.participants || [],
            sender
        );

        const admin = isAdmin(participant);

        const owners = [
            ...(Array.isArray(config?.mainOwner)
                ? config.mainOwner
                : []),
            process.env.MAIN_OWNER || ""
        ].map(digits);

        const owner =
            !!isOwner ||
            !!m?.key?.fromMe ||
            owners.includes(digits(sender));

        if (!admin && !owner) {
            return reply("❌ Only group admins or the bot owner can use this.");
        }

        const input = String(args[0] || "").toLowerCase();
        const db = loadDB();
        const enabled = db[from] === true;

        if (input === "on") {
            db[from] = true;
            saveDB(db);

            return reply(
                "🛡️ *ANTIGCBUG ENABLED* ✅\n\n" +
                "Suspicious-message moderation is active in this group."
            );
        }

        if (input === "off") {
            delete db[from];
            saveDB(db);

            return reply("❌ Anti-GCbug disabled for this group.");
        }

        if (input === "status") {
            return reply(
                `🛡️ *ANTIGCBUG STATUS*\n\n` +
                `Protection: ${enabled ? "ON ✅" : "OFF ❌"}`
            );
        }

        return reply(
            `🛡️ *FACELESS ANTIGCBUG*\n\n` +
            `Status: ${enabled ? "ON ✅" : "OFF ❌"}\n\n` +
            `.antigcbug on\n` +
            `.antigcbug off\n` +
            `.antigcbug status`
        );
    }
};
