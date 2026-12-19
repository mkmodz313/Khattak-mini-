// MK MODZ 313 - YouTube downloader: .yta <link/naam> (audio)   .ytv <link/naam> (video)
const { cmd } = require('../arslan');
const axios = require('axios');
const yts = require('yt-search');
const config = require('../config');
const { UA, findUrl, sendMedia, quotedOpts } = require('../lib/dlutils');

const YT_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/i;

// link ya naam -> { url, title, thumb }
async function resolveVideo(input) {
    const id = (String(input).match(YT_RE) || [])[1];
    if (id) {
        let title = null, thumb = null;
        try { const v = await yts({ videoId: id }); title = v && v.title; thumb = v && v.thumbnail; } catch (_) {}
        return { url: `https://www.youtube.com/watch?v=${id}`, title, thumb };
    }
    const r = await yts(input);
    const v = r && r.videos && r.videos[0];
    if (!v) throw new Error('YouTube par kuch nahi mila');
    return { url: v.url, title: v.title, thumb: v.thumbnail };
}

async function getAudio(url) {
    const tries = [
        async () => {   // RapidAPI (aapki HTML wali)
            const r = await axios.get('https://yt-search-and-download-mp3.p.rapidapi.com/mp3', {
                params: { url }, timeout: 60000,
                headers: { 'x-rapidapi-host': 'yt-search-and-download-mp3.p.rapidapi.com', 'x-rapidapi-key': config.RAPIDAPI_KEY },
            });
            if (r.data && r.data.success && r.data.download) return { link: r.data.download, title: r.data.title };
            throw new Error('rapidapi: ' + JSON.stringify(r.data).slice(0, 120));
        },
        async () => {
            const r = await axios.get('https://arslan-apis-v2.vercel.app/download/ytmp3', { params: { url }, timeout: 60000 });
            const link = findUrl(r.data && r.data.result);
            if (link) return { link, title: r.data.result && r.data.result.title };
            throw new Error('arslan-api: link nahi mila');
        },
        async () => {
            const r = await axios.get('https://api.giftedtech.my.id/api/download/ytmp3', { params: { apikey: 'gifted', url }, timeout: 60000 });
            const link = findUrl(r.data && r.data.result);
            if (link) return { link, title: r.data.result && r.data.result.title };
            throw new Error('gifted: link nahi mila');
        },
    ];
    return firstOk(tries, 'audio');
}

async function getVideo(url) {
    const tries = [
        async () => {
            const r = await axios.get('https://arslan-apis-v2.vercel.app/download/ytmp4', { params: { url }, timeout: 90000 });
            const link = findUrl(r.data && r.data.result);
            if (link) return { link, title: r.data.result && r.data.result.title };
            throw new Error('arslan-api: link nahi mila');
        },
        async () => {
            const r = await axios.get('https://api.giftedtech.my.id/api/download/ytmp4', { params: { apikey: 'gifted', url }, timeout: 90000 });
            const link = findUrl(r.data && r.data.result);
            if (link) return { link, title: r.data.result && r.data.result.title };
            throw new Error('gifted: link nahi mila');
        },
    ];
    return firstOk(tries, 'video');
}

async function firstOk(tries, label) {
    let last;
    for (const run of tries) {
        try { return await run(); }
        catch (e) { last = e; console.error(`[yt ${label}] source failed:`, e.message); }
    }
    throw last || new Error('koi source kaam nahi kar raha');
}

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
