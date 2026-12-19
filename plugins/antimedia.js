const { cmd } = require('../arslan');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');
const { getFeature, setFeature } = require('../data/Features');
const { MEDIA_TYPES } = require('../lib/auto-features');

const ICONS = { photo: '🖼️', video: '🎬', gif: '🎞️', voice: '🎙️', audio: '🎵', sticker: '🧩', document: '📄', contact: '👤', location: '📍', poll: '📊' };

async function isAllowed(conn, mek, from, isOwner) {
    if (isOwner) return true;
    const { participants } = await conn.groupMetadata(from);
    const mine = [mek.key.participant, mek.key.participantAlt].filter(Boolean).map(jidNormalizedUser);
    return participants.some(p => p.admin && [p.id, p.lid, p.phoneNumber].filter(Boolean).map(jidNormalizedUser).some(j => mine.includes(j)));
}

// .antiphoto, .antivideo, .antigif, .antivoice, .antiaudio, .antisticker ...
for (const [name, info] of Object.entries(MEDIA_TYPES)) {
    cmd({
        pattern: `anti${name}`,
        desc: `Delete ${info.label.toLowerCase()} messages from members`,
        category: 'group',
        react: ICONS[name] || '🚫'
    }, async (conn, mek, m, { from, args, isGroup, isOwner, reply }) => {
        try {
            if (!isGroup) return reply('*Yeh command sirf group mein chalti hai.*');
            if (!(await isAllowed(conn, mek, from, isOwner))) return reply('*Yeh command sirf admin ya owner ke liye hai.*');

            const mode = args[0]?.toLowerCase();
            if (mode === 'on' || mode === 'off') {
                await setFeature(`anti${name}:${from}`, mode === 'on');
                return reply(mode === 'on'
                    ? `*✅ ANTI-${info.label.toUpperCase()} ON*\nMembers ka ${info.label.toLowerCase()} delete hoga (admins allowed). Bot ko group admin banayen.`
                    : `*❌ ANTI-${info.label.toUpperCase()} OFF*`);
            }
            const current = await getFeature(`anti${name}:${from}`);
            reply(`*ANTI-${info.label.toUpperCase()}:* ${current ? 'ON' : 'OFF'}\n.anti${name} on / .anti${name} off`);
        } catch (e) {
            console.error(`Anti${name} error:`, e);
            reply('❌ Setting save nahi hui.');
        }
    });
}

// .antimedia  -> shows what is ON, or turns every type on/off at once
cmd({
    pattern: 'antimedia',
    alias: ['antistatus', 'antilist'],
    desc: 'Show or switch all anti-media filters of this group',
    category: 'group',
    react: '🛡️'
}, async (conn, mek, m, { from, args, isGroup, isOwner, reply }) => {
    try {
        if (!isGroup) return reply('*Yeh command sirf group mein chalti hai.*');
        if (!(await isAllowed(conn, mek, from, isOwner))) return reply('*Yeh command sirf admin ya owner ke liye hai.*');

        const mode = args[0]?.toLowerCase();
        if (mode === 'on' || mode === 'off') {
            for (const name of Object.keys(MEDIA_TYPES)) await setFeature(`anti${name}:${from}`, mode === 'on');
            return reply(`*${mode === 'on' ? '✅' : '❌'} SAARE ANTI-MEDIA FILTERS ${mode.toUpperCase()}*`);
        }
        let text = '*🛡️ ANTI-MEDIA STATUS*\n';
        for (const name of Object.keys(MEDIA_TYPES)) {
            text += `\n${ICONS[name] || '•'} anti${name}: ${(await getFeature(`anti${name}:${from}`)) ? 'ON ✅' : 'OFF ❌'}`;
        }
        reply(`${text}\n\n.antimedia on / .antimedia off`);
    } catch (e) {
        console.error('Antimedia error:', e);
        reply('❌ Status nahi mila.');
    }
});
