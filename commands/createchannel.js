
 // Commands/createchannel.js
 // .createchannel Channel Name | Channel Description

function digits(v) {
    return String(v || "").split(":")[0].replace(/\D/g, "");
}

function getSenderIds(m, sender) {
    const ids = new Set();

    [
        sender,
        m?.sender,
        m?.key?.participant,
        m?.key?.participantAlt,
        m?.key?.remoteJidAlt
    ].forEach(value => {
        const number = digits(value);
        if (number) ids.add(number);
    });

    return ids;
}

function isOwner(sock, m, sender, config) {
    if (m?.key?.fromMe || m?.fromMe || m?.isOwner) {
        return true;
    }

    const ids = getSenderIds(m, sender);

    const botIds = [
        sock?.user?.id,
        sock?.user?.lid
    ].map(digits).filter(Boolean);

    const owners = [
        ...(config?.mainOwner || []),
        process.env.MAIN_OWNER,
        process.env.OWNER_NUMBER
    ].map(digits).filter(Boolean);

    return botIds.some(id => ids.has(id)) ||
        owners.some(id => ids.has(id));
}

module.exports = {
    name: "createchannel",

    aliases: [
        "createch",
        "newchannel",
        "makechannel",
        "channelcreate"
    ],

    desc: "Create a WhatsApp Channel",
    category: "Channel",
    ownerOnly: true,

    execute: async (a, b, c) => {
        let sock, m, args, from, sender, config, reply;

        if (a?.sock) {
            ({
                sock,
                m,
                args = [],
                from,
                sender,
                config,
                reply
            } = a);
        } else {
            sock = a;
            m = b;

            const ctx = c || {};

            args = ctx.args || [];
            from = ctx.from || m?.chat || m?.from;
            sender = ctx.sender || m?.sender;
            config = ctx.config;
            reply = ctx.reply || m?.reply;
        }

        if (!sock) return;

        if (!reply) {
            reply = async text =>
                sock.sendMessage(
                    from,
                    { text: String(text) },
                    { quoted: m }
                );
        }

        if (!isOwner(sock, m, sender, config)) {
            return reply("❌ OWNER ONLY\nOnly the bot owner can create channels.");
        }

        // Parse channel name and description.
        const fullText = Array.isArray(args)
            ? args.join(" ").trim()
            : String(args || "").trim();

        const separator = fullText.indexOf("|");

        const channelName = (
            separator === -1
                ? fullText
                : fullText.slice(0, separator)
        ).trim();

        const description = (
            separator === -1
                ? "Welcome to my WhatsApp Channel."
                : fullText.slice(separator + 1)
        ).trim();

        if (!channelName) {
            return reply(
                "❌ CHANNEL NAME REQUIRED\n\n" +
                "Usage:\n" +
                ".createchannel My Channel\n\n" +
                "With description:\n" +
                ".createchannel My Channel | Welcome everyone!"
            );
        }

        if (typeof sock.newsletterCreate !== "function") {
            return reply(
                "❌ CHANNEL CREATION NOT SUPPORTED\n\n" +
                "Your connected Baileys socket does not expose newsletterCreate(). " +
                "Check your installed Baileys version."
            );
        }

        await reply(
            "⏳ CREATING WHATSAPP CHANNEL\n\n" +
            `📢 Name: ${channelName}\n` +
            `📝 Description: ${description}`
        );

        try {
            // Create actual WhatsApp newsletter/channel.
            const result = await sock.newsletterCreate(
                channelName,
                description
            );

            const channelId = result?.id || result?.jid;

            if (!channelId) {
                throw new Error(
                    "WhatsApp returned no channel ID. Creation could not be verified."
                );
            }

            let invite = result?.invite || result?.inviteCode || "";

            // Retrieve invite code if not returned by creation.
            if (!invite && typeof sock.newsletterGetInviteCode === "function") {
                try {
                    invite = await sock.newsletterGetInviteCode(channelId);
                } catch (err) {
                    console.error("[CHANNEL INVITE ERROR]", err.message);
                }
            }

            if (invite && !String(invite).startsWith("http")) {
                invite = `https://whatsapp.com/channel/${invite}`;
            }

            return reply(
                "┏━━━━━━━━━━━━━━━━━━━━\n" +
                "┃ ✅ CHANNEL CREATED\n" +
                "┣━━━━━━━━━━━━━━━━━━━━\n" +
                `┃ 📢 Name: ${channelName}\n` +
                `┃ 📝 Description: ${description}\n` +
                `┃ 🆔 ID: ${channelId}\n` +
                "┣━━━━━━━━━━━━━━━━━━━━\n" +
                (invite
                    ? `┃ 🔗 Link: ${invite}\n`
                    : "┃ ⚠️ Invite link unavailable\n") +
                "┗━━━━━━━━━━━━━━━━━━━━"
            );

        } catch (error) {
            console.error("[CREATE CHANNEL ERROR]", error);

            return reply(
                "┏━━━━━━━━━━━━━━━━━━━━\n" +
                "┃ ❌ CHANNEL CREATION FAILED\n" +
                "┣━━━━━━━━━━━━━━━━━━━━\n" +
                `┃ Error: ${error?.message || "Unknown error"}\n` +
                "┣━━━━━━━━━━━━━━━━━━━━\n" +
                "┃ Check your Baileys version,\n" +
                "┃ WhatsApp connection and account\n" +
                "┃ channel creation permissions.\n" +
                "┗━━━━━━━━━━━━━━━━━━━━"
            );
        }
    }
};
