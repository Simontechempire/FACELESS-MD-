
"use strict";

// ============================================
// FACELESS X MD - GC ANTICALL
// Baileys 7.2.4
// .gcanticall on / off / status
// ============================================

const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "database");
const attached = new WeakSet();
const processing = new Set();

function digits(value) {
    return String(value || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "");
}

function getFile(botId) {
    return path.join(DIR, `gcanticall_${botId}.json`);
}

function load(botId) {
    try {
        const data = JSON.parse(
            fs.readFileSync(getFile(botId), "utf8")
        );

        return data && typeof data === "object" ? data : {};
    } catch {
        return {};
    }
}

function save(botId, data) {
    fs.mkdirSync(DIR, { recursive: true });

    fs.writeFileSync(
        getFile(botId),
        JSON.stringify(data, null, 2)
    );
}

function isAdmin(participant) {
    return (
        participant?.admin === "admin" ||
        participant?.admin === "superadmin"
    );
}

function participantIds(participant) {
    return [
        participant?.id,
        participant?.lid,
        participant?.phoneNumber,
        participant?.jid,
        participant?.pn
    ].filter(Boolean).map(String);
}

function findParticipant(participants, jid) {
    if (!jid) return null;

    const target = String(jid);

    const exact = participants.find(participant =>
        participantIds(participant).includes(target)
    );

    if (exact) return exact;

    const number = digits(target);
    if (number.length < 7) return null;

    return participants.find(participant =>
        participantIds(participant).some(
            id => digits(id) === number
        )
    ) || null;
}

async function getGroupInfo(sock, group, caller) {
    const metadata = await sock.groupMetadata(group);
    const participants = metadata.participants || [];

    const callerParticipant = findParticipant(
        participants,
        caller
    );

    const botParticipant = findParticipant(
        participants,
        sock.user?.id
    );

    return {
        metadata,
        callerAdmin: isAdmin(callerParticipant),
        botAdmin: isAdmin(botParticipant)
    };
}

function getOwnerNumbers(config = {}) {
    return [
        ...(Array.isArray(config.mainOwner)
            ? config.mainOwner
            : []),

        ...(Array.isArray(global.config?.mainOwner)
            ? global.config.mainOwner
            : []),

        process.env.MAIN_OWNER || "",
        process.env.OWNER_NUMBER || ""
    ].map(digits).filter(Boolean);
}

// Only use an explicitly supplied group JID.
// Never mistake a caller JID for a group JID.
function extractCallInfo(call) {
    if (!call || typeof call !== "object") return null;

    const group =
        call.groupJid ||
        call.chatId ||
        call.group ||
        null;

    const eventFrom = call.from || null;

    const caller =
        call.participant ||
        call.caller ||
        call.peerJid ||
        call.phoneNumber ||
        (
            eventFrom &&
            !String(eventFrom).endsWith("@g.us")
                ? eventFrom
                : null
        );

    const callId = call.id || call.callId;

    if (!group || !String(group).endsWith("@g.us")) {
        return null;
    }

    if (!caller || String(caller).endsWith("@g.us")) {
        return null;
    }

    // Baileys rejectCall requires the original event's id and from.
    if (!callId || !eventFrom) return null;

    return {
        group: String(group),
        caller: String(caller),
        callId: String(callId),
        callFrom: String(eventFrom)
    };
}

async function rejectIncomingCall(sock, callId, callFrom) {
    if (typeof sock.rejectCall !== "function") {
        console.log(
            "[GCANTICALL] rejectCall is unavailable on this socket."
        );
        return false;
    }

    try {
        await sock.rejectCall(callId, callFrom);

        console.log(
            `[GCANTICALL] Rejected call from ${callFrom}`
        );

        return true;
    } catch (error) {
        console.error(
            "[GCANTICALL REJECT FAILED]",
            error.message
        );

        return false;
    }
}

async function handleCall(sock, call) {
    try {
        // Process incoming offers only.
        if (call?.status !== "offer") return;

        const info = extractCallInfo(call);
        if (!info) return;

        const {
            group,
            caller,
            callId,
            callFrom
        } = info;

        const botId = digits(sock.user?.id);
        if (!botId) return;

        if (digits(caller) === botId) return;

        const db = load(botId);

        if (db[group]?.enabled !== true) return;

        const uniqueCall = `${botId}:${group}:${callId}`;

        if (processing.has(uniqueCall)) return;
        processing.add(uniqueCall);

        try {
            const groupInfo = await getGroupInfo(
                sock,
                group,
                caller
            );

            // Allow group administrators.
            if (groupInfo.callerAdmin) {
                console.log(
                    "[GCANTICALL] Admin caller allowed:",
                    caller
                );
                return;
            }

            // Allow configured bot owners.
            const ownerNumbers = getOwnerNumbers();

            if (ownerNumbers.includes(digits(caller))) {
                console.log(
                    "[GCANTICALL] Owner caller allowed:",
                    caller
                );
                return;
            }

            console.log(
                `[GCANTICALL] Non-admin group call: ${caller} | ${group}`
            );

            const rejected = await rejectIncomingCall(
                sock,
                callId,
                callFrom
            );

            if (rejected) {
                await sock.sendMessage(group, {
                    text:
                        `🚫 @${digits(caller)} is not allowed to initiate group calls.\n\n` +
                        `📵 Incoming call rejection requested by GC Anticall.`,
                    mentions: [caller]
                }).catch(error => {
                    console.error(
                        "[GCANTICALL MESSAGE ERROR]",
                        error.message
                    );
                });
            }
        } finally {
            processing.delete(uniqueCall);
        }
    } catch (error) {
        console.error(
            "[GCANTICALL ERROR]",
            error.message
        );
    }
}

function attachEngine(sock) {
    if (!sock?.ev || attached.has(sock)) return;

    attached.add(sock);

    sock.ev.on("call", async calls => {
        const list = Array.isArray(calls) ? calls : [calls];

        for (const call of list) {
            await handleCall(sock, call);
        }
    });

    console.log("[GCANTICALL] Engine attached.");
}

module.exports = {
    name: "gcanticall",
    aliases: [
        "anticallgc",
        "groupanticall",
        "nogccall"
    ],
    desc: "Reject non-admin incoming group calls where supported",
    category: "Group",
    ownerOnly: false,

    attachEngine,

    onMessage: async ({ sock }) => {
        attachEngine(sock);
    },

    execute: async (a, b, c) => {
        let sock;
        let m;
        let args;
        let from;
        let sender;
        let isOwner;
        let config;
        let reply;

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

        if (!sock || !from) return;

        if (!reply) {
            reply = text =>
                sock.sendMessage(
                    from,
                    { text },
                    { quoted: m }
                );
        }

        attachEngine(sock);

        if (!String(from).endsWith("@g.us")) {
            return reply(
                "❌ Use this command inside a group."
            );
        }

        let groupInfo;

        try {
            groupInfo = await getGroupInfo(
                sock,
                from,
                sender
            );
        } catch (error) {
            return reply(
                `❌ Group information error: ${error.message}`
            );
        }

        const senderNumbers = [
            sender,
            m?.sender,
            m?.key?.participant
        ].map(digits).filter(Boolean);

        const senderAdmin = senderNumbers.some(number =>
            groupInfo.metadata.participants.some(participant =>
                isAdmin(participant) &&
                participantIds(participant).some(
                    id => digits(id) === number
                )
            )
        );

        const ownerNumbers = getOwnerNumbers(config);

        const owner =
            Boolean(isOwner) ||
            Boolean(m?.key?.fromMe) ||
            senderNumbers.some(number =>
                ownerNumbers.includes(number)
            );

        if (!senderAdmin && !owner) {
            return reply(
                "⛔ Only group admins or the bot owner can configure GC Anticall."
            );
        }

        const botId = digits(sock.user?.id);

        if (!botId) {
            return reply(
                "❌ Bot identity is not ready. Try again after connection."
            );
        }

        const db = load(botId);

        const action = String(
            args[0] || "status"
        ).toLowerCase();

        if (!db[from]) {
            db[from] = { enabled: false };
        }

        if (action === "on") {
            db[from].enabled = true;
            save(botId, db);

            return reply(
                `📵 *GC ANTICALL ENABLED* ✅\n\n` +
                `Non-admin group calls: REJECT\n` +
                `Admin exemption: ON\n` +
                `Bot admin: ${groupInfo.botAdmin ? "YES ✅" : "NO ❌"}\n\n` +
                `Note: Rejection depends on the call event exposing the required group and caller information.`
            );
        }

        if (action === "off") {
            db[from].enabled = false;
            save(botId, db);

            return reply(
                "❌ GC Anticall disabled for this group."
            );
        }

        if (action === "status") {
            return reply(
                `📵 *GC ANTICALL STATUS*\n\n` +
                `Protection: ${db[from].enabled ? "ON ✅" : "OFF ❌"}\n` +
                `Bot admin: ${groupInfo.botAdmin ? "YES ✅" : "NO ❌"}\n` +
                `Your admin status: ${senderAdmin ? "YES ✅" : "NO ❌"}\n\n` +
                `*.gcanticall on*\n` +
                `*.gcanticall off*\n` +
                `*.gcanticall status*`
            );
        }

        return reply(
            "❌ Use .gcanticall on / off / status"
        );
    }
};
