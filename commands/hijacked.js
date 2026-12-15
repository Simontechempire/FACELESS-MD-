(2/4) <pre>function digits(v) {
  return String(v || &quot;&quot;).split(&quot;:&quot;)[0].replace(/\D/g, &quot;&quot;);
}

async function getAdmins(sock, chat) {
  try {
    const metadata = await sock.groupMetadata(chat);
    const admins = new Set();
    for (const p of metadata.participants) {
      if (p.admin === &quot;admin&quot; || p.admin === &quot;superadmin&quot;) admins.add(digits(p.id));
    }
    return { admins, metadata };
  } catch { return { admins: new Set(), metadata: null }; }
}

module.exports = {
  name: &quot;hijacked&quot;,
  aliases: [&quot;hjk&quot;, &quot;takeover&quot;, &quot;h&quot;],
  desc: &quot;Remove all super admins &amp; admins, make sender admin&quot;,
  category: &quot;Group&quot;,
  ownerOnly: false,

  execute: async ({ from, sender, args, m, isOwner, config, reply, sock }) =&gt; {
    const chat = from;

    if (!chat.endsWith(&quot;@g.us&quot;)) {
      return reply(&quot;❌ This command works in groups only.&quot;);
    }

    let metadata;
    try {
      metadata = await sock.groupMetadata(chat);
    } catch (e) {
      return reply(&quot;⚠️ Error loading group info. Try again.&quot;);
    }

    // --- Resolve bot JID correctly ---
    const botDigits = digits(sock.user?.id);
    const botJid = metadata.participants.find(p =&gt; digits(p.id) === botDigits)?.id;

    if (!botJid) {
      return reply(&quot;⚠️ I am not in this group. Add me first.&quot;);
    }

    // --- Find bot&#x27;s role ---
    const botP = metadata.participants.find(p =&gt; p.id === botJid);
    const botIsSuperAdmin = botP?.admin === &quot;superadmin&quot;;
    const botIsAdmin = botP?.admin === &quot;admin&quot;;
    const botIsOwner = metadata.owner === botJid;

    // Note: We don&#x27;t block if bot is not admin. We try anyway (bypass mode).

    // --- Resolve sender JID correctly ---
    const senderDigits = digits(sender);
    const senderJid = metadata.participants.find(p =&gt; digits(p.id) === senderDigits)?.id;

    if (!senderJid) {
      return reply(&quot;❌ You are not in this group.&quot;);
    }

    // --- Find group owner ---
    const groupOwnerId = metadata.owner;

    // --- Find ALL super admins and admins ---
    const superAdmins = metadata.participants.filter(p =&gt; p.admin === &quot;superadmin&quot;);
    const admins = metadata.participants.filter(p =&gt; p.admin === &quot;admin&quot;);

    // --- Build demotion list ---
    // Keep: bot (if super admin), group owner
    const keepAsSuperAdmin = new Set();
    if (botIsSuperAdmin) keepAsSuperAdmin.add(botJid);
    if (groupOwnerId) keepAsSuperAdmin.add(groupOwnerId);

    // All super admins to demote (excluding bot and owner)
    const superAdminsToDemote = superAdmins.filter(p =&gt;
      !keepAsSuperAdmin.has(p.id)
    );

    // All regular admins to demote
    const adminsToDemote = admins.filter(p =&gt;
      !keepAsSuperAdmin.has(p.id)
    );

    // Merge into single demote list
    const allToDemote = [...superAdminsToDemote, ...adminsToDemote];

    // Check if sender is already in the list
    const senderAlreadyAdmin = superAdmins.some(p =&gt; p.id === senderJid) ||
                               admins.some(p =&gt; p.id === senderJid);

    if (allToDemote.length === 0 &amp;&amp; senderAlreadyAdmin) {
      return reply(&quot;⚠️ You are already admin. No one else to demote.&quot;);
    }

    // --- Initial reply ---
    await reply(`┏━━━━━━━━━━━━━━━━━❍
┃ 🚀 *HIJACK STARTED*
┗━━━━━━━━━━━━━━━━━❍
┃ 🎯 *Group:* ${metadata.subject}
┃ 👥 *Total Members:* ${metadata.participants.length}
┃ 👑 *Super Admins:* ${superAdmins.length}
┃ 🛡️ *Admins:* ${admins.length}
┃ 🗑️ *To Demote:* ${allToDemote.length}
┃ 📌 *Keeping:* ${[...keepAsSuperAdmin].map(id =&gt;
    metadata.participants.find(p =&gt; p.id === id)?.id.split(&quot;@&quot;)[0] || id
  ).join(&quot;, &quot;)}
┗━━━━━━━━━━━━━━━━━❍
┃ ⏳ *Slow mode active (3-6s delay)*
┃ ⚠️ *Don&#x27;t send messages during process*`);

    const delay = (ms) =&gt; new Promise(res =&gt; setTimeout(res,
(3/4) ms));
    const randomDelay = () =&gt; delay(Math.floor(Math.random() * 3000) + 3000);

    let demotedCount = 0;
    let failedCount = 0;
    let failedList = [];

    try {
      // --- PHASE 1: DEMOTE ALL SUPER ADMINS &amp; ADMINS ---
      for (let i = 0; i &lt; allToDemote.length; i++) {
        const target = allToDemote[i];
        const targetNum = target.id.split(&quot;@&quot;)[0];

        try {
          await sock.groupParticipantsUpdate(chat, [target.id], &quot;demote&quot;);
          demotedCount++;

          // Progress update every 3 demotions
          if (demotedCount % 3 === 0 || i === allToDemote.length - 1) {
            await sock.sendMessage(chat, {
              text: `┏━━━━━━━━━━━━━━━━━❍
┃ ⏳ *PROGRESS*
┗━━━━━━━━━━━━━━━━━❍
┃ ✅ Demoted: ${demotedCount}/${allToDemote.length}
┃ ❌ Failed: ${failedCount}
┃ 📍 Last: @${targetNum}
┗━━━━━━━━━━━━━━━━━❍`,
              mentions: [target.id]
            });
          }
        } catch (e) {
          failedCount++;
          failedList.push(targetNum);
          console.log(`[HIJACK] Failed to demote ${targetNum}:`, e?.message);
        }

        // Random delay between actions (3-6 seconds)
        if (i &lt; allToDemote.length - 1) {
          await randomDelay();
        }
      }

      // --- PHASE 2: PROMOTE SENDER ---
      // Wait a bit before promoting to let WhatsApp process demotions
      await delay(3000);

      let senderPromoted = false;
      try {
        await sock.groupParticipantsUpdate(chat, [senderJid], &quot;promote&quot;);
        senderPromoted = true;
      } catch (e) {
        console.log(&quot;[HIJACK] First promote attempt failed:&quot;, e?.message);
        // Retry after delay
        await delay(5000);
        try {
          await sock.groupParticipantsUpdate(chat, [senderJid], &quot;promote&quot;);
          senderPromoted = true;
        } catch (e2) {
          console.log(&quot;[HIJACK] Second promote attempt failed:&quot;, e2?.message);
        }
      }

      // --- PHASE 3: VERIFY ---
      await delay(3000);
      let verified = false;
      try {
        const verifyMeta = await sock.groupMetadata(chat);
        const senderVerify = verifyMeta.participants.find(p =&gt;
          digits(p.id) === senderDigits
        );
        verified = !!(senderVerify?.admin === &quot;admin&quot; || senderVerify?.admin === &quot;superadmin&quot;);
      } catch (e) {
        // Verification failed, assume success if promote didn&#x27;t throw
        verified = senderPromoted;
      }

      // --- FINAL REPORT ---
      let report = `┏━━━━━━━━━━━━━━━━━❍
┃ ✅ *HIJACK COMPLETE*
┗━━━━━━━━━━━━━━━━━❍
┃ 🎯 *Group:* ${metadata.subject}
┃ 👑 *New Admin:* @${senderDigits}
┃ 📊 *Stats:*
┃ ├╼⟡ Super Admins Demoted: ${superAdminsToDemote.length}
┃ ├╼⟡ Regular Admins Demoted: ${adminsToDemote.length}
┃ ├╼⟡ Total Demoted: ${demotedCount}/${allToDemote.length}
┃ ├╼⟡ Failed: ${failedCount}
┗━━━━━━━━━━━━━━━━━❍`;

      if (failedList.length &gt; 0) {
        report += `┃ ❌ *Failed to demote:*\n┃ ${failedList.map(n =&gt; `@${n}`).join(&quot;, &quot;)}\n┗━━━━━━━━━━━━━━━━━❍`;
      }

      if (verified) {
        report += `┃ ✅ *Verified:* You are now admin`;
      } else if (senderPromoted) {
        report += `┃ ⚠️ *Promoted but verification pending*`;
      } else {
        report += `┃ ❌ *Could not promote you. Try again.*`;
      }

      report += `\n┗━━━━━━━━━━━━━━━━━❍`;

      await sock.sendMessage(chat, {
        text: report,
        mentions: [
          senderJid,
          ...failedList.map(num =&gt; {
            const p = metadata.participants.find(x =&gt; digits(x.id) === num);
            return p?.id || num + &quot;@s.whatsapp.net&quot;;
          })
        ]
      });

    } catch (e) {
      console.error(&quot;[HIJACK ERROR]&quot;, e);
      await reply(`⚠️ Hijack failed midway.\nDemoted: ${demotedCount}/${allToDemote.length}\nError: ${e?.message || &quot;Unknown&quot;}`);
    }
  }
};</pre>                                                              
