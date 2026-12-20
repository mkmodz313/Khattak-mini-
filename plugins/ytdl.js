// MK MODZ 313 - YouTube downloader: .yta <link/naam> (audio)   .ytv <link/naam> (video)
const { cmd } = require('../arslan');
const axios = require('axios');
const yts = require('yt-search');
const config = require('../config');
const { UA, findUrl, sendMedia, quotedOpts } = require('../lib/dlutils');

const YT_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/i;

const yt = require('../lib/ytapi');
const resolveVideo = yt.search;
const getAudio = yt.audio;
const getVideo = yt.video;

const safeName = t => String(t || 'youtube').replace(/[\\/:*?"<>|]/g, '').slice(0, 80);

cmd({
    pattern: "yta",
    alias: ["ytaudio", "ytmp3", "yt3"],
    desc: "YouTube audio (MP3): .yta <link ya naam>",
    category: "download",
    react: "🎧",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("❌ YouTube link ya gaane ka naam likho.\nExample: `.yta tum hi ho`");
        const v = await resolveVideo(q);
        await reply(`⏳ *${v.title || 'Audio'}* download ho raha hai...`);
        const a = await getAudio(v.url);
        await sendMedia(conn, from, 'audio', a.link, { mimetype: 'audio/mpeg', fileName: `${safeName(a.title || v.title)}.mp3`, ptt: false }, quotedOpts(from, mek));
    } catch (e) {
        console.error('yta error:', e.message);
        reply(`❌ Audio download nahi hui: ${e.message}`);
    }
});

cmd({
    pattern: "ytv",
    alias: ["ytvideo", "ytmp4", "yt4"],
    desc: "YouTube video (MP4): .ytv <link ya naam>",
    category: "download",
    react: "📹",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("❌ YouTube link ya video ka naam likho.\nExample: `.ytv https://youtu.be/xxxx`");
        const v = await resolveVideo(q);
        await reply(`⏳ *${v.title || 'Video'}* download ho rahi hai...`);
        const d = await getVideo(v.url);
        await sendMedia(conn, from, 'video', d.link, {
            mimetype: 'video/mp4',
            fileName: `${safeName(d.title || v.title)}.mp4`,
            caption: `📹 *${d.title || v.title || 'YouTube'}*\n\n> ${config.BOT_FOOTER}`,
        }, quotedOpts(from, mek));
    } catch (e) {
        console.error('ytv error:', e.message);
        reply(`❌ Video download nahi hui: ${e.message}`);
    }
});
