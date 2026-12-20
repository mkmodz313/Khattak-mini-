// MK MODZ 313 - .song / .play / .audio  (YouTube audio)
const { cmd } = require('../arslan');
const config = require('../config');
const yt = require('../lib/ytapi');
const { sendMedia, quotedOpts } = require('../lib/dlutils');

cmd({
    pattern: "song",
    alias: ["play", "mp3", "gana", "music", "audio"],
    desc: "YouTube se gaana (audio): .song <naam ya link>",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("❌ Gaane ka naam ya YouTube link likho.\nExample: `.song lutt putt gaya`");
        const v = await yt.search(q);
        try {
            await conn.sendMessage(from, {
                image: { url: v.thumb },
                caption: `🎧 *${v.title || 'Song'}*\n${v.duration ? `⏱️ ${v.duration}\n` : ''}⏳ Audio bhej raha hoon...\n\n> ${config.BOT_FOOTER}`
            }, quotedOpts(from, mek));
        } catch (_) {}
        const a = await yt.audio(v.url);
        await sendMedia(conn, from, 'audio', a.link, {
            mimetype: 'audio/mpeg', fileName: `${yt.safeName(a.title || v.title)}.mp3`, ptt: false
        }, quotedOpts(from, mek));
    } catch (e) {
        console.error('song error:', e.message);
        reply(`❌ Gaana download nahi hua.\n_${e.message}_\n\nThodi der baad dobara try karo.`);
    }
});
