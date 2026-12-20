// MK MODZ 313 - .video / .vid (YouTube video)
const { cmd } = require('../arslan');
const config = require('../config');
const yt = require('../lib/ytapi');
const { sendMedia, quotedOpts } = require('../lib/dlutils');

cmd({
    pattern: "video",
    alias: ["vid", "playvideo"],
    desc: "YouTube se video: .video <naam ya link>",
    category: "download",
    react: "🎬",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("❌ Video ka naam ya YouTube link likho.\nExample: `.video pasoori`");
        const v = await yt.search(q);
        try {
            await conn.sendMessage(from, {
                image: { url: v.thumb },
                caption: `🎬 *${v.title || 'Video'}*\n${v.duration ? `⏱️ ${v.duration}\n` : ''}⏳ Video bhej raha hoon...\n\n> ${config.BOT_FOOTER}`
            }, quotedOpts(from, mek));
        } catch (_) {}
        const d = await yt.video(v.url);
        await sendMedia(conn, from, 'video', d.link, {
            mimetype: 'video/mp4', fileName: `${yt.safeName(d.title || v.title)}.mp4`,
            caption: `🎬 *${d.title || v.title || 'YouTube'}*\n\n> ${config.BOT_FOOTER}`
        }, quotedOpts(from, mek));
    } catch (e) {
        console.error('video error:', e.message);
        reply(`❌ Video download nahi hui.\n_${e.message}_\n\nThodi der baad dobara try karo.`);
    }
});
