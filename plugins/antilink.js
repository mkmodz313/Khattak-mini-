const { cmd } = require('../arslan');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { getFeature, setFeature, resetStrikes } = require('../data/Features');

cmd({
    pattern: "antilink",
    alias: ["antilinks"],
    desc: "Delete links, remove after 3 warnings",
    category: "group",
    react: "🔗"
}, async (conn, mek, m, { from, args, isGroup, isOwner, reply }) => {
    try {
        if (!isGroup) return reply("*Yeh command sirf group mein chalti hai.*");

        const { participants } = await conn.groupMetadata(from);
        const mine = [mek.key.participant, mek.key.participantAlt].filter(Boolean).map(jidNormalizedUser);
        const isAdmin = participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser).some(j => mine.includes(j)));
        if (!isOwner && !isAdmin) return reply("*Yeh command sirf admin ya owner ke liye hai.*");

        const mode = args[0]?.toLowerCase();
        if (mode === 'on' || mode === 'off') {
            if (mode === 'on') await resetStrikes(from);
            await setFeature(`antilink:${from}`, mode === 'on');
            return reply(mode === 'on'
                ? "*✅ ANTI-LINK ON*\n3 warnings ke baad 4th link par remove hoga. Bot ko group admin banayen."
                : "*❌ ANTI-LINK OFF*");
        }
        const current = await getFeature(`antilink:${from}`);
        reply(`*ANTI-LINK:* ${current ? 'ON' : 'OFF'}\n.antilink on / .antilink off`);
    } catch (e) {
        console.error("Antilink command error:", e);
        reply("❌ Setting save nahi hui.");
    }
});
