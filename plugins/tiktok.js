// MK MODZ 313 - TikTok downloader: .tiktok <link> (video)   .tiktokmp3 <link> (audio)
const { cmd } = require('../arslan');
const axios = require('axios');
const config = require('../config');
const { UA, sendMedia, quotedOpts } = require('../lib/dlutils');

const TT_RE = /https?:\/\/(?:www\.|vm\.|vt\.|m\.)?tiktok\.com\/\S+/i;

function abs(u, base) { return u && u.startsWith('/') ? base + u : u; }

// 1) RapidAPI (aapki HTML wali key)  2) tikwm.com (free, same format)
async function fetchTikTok(link) {
    const tries = [
        async () => {
            const r = await axios.get('https://tiktok-video-no-watermark2.p.rapidapi.com/', {
                params: { url: link }, timeout: 30000,
                headers: { 'x-rapidapi-host': 'tiktok-video-no-watermark2.p.rapidapi.com', 'x-rapidapi-key': config.RAPIDAPI_KEY },
            });
            return r.data;
        },
        async () => (await axios.get('https://www.tikwm.com/api/', { params: { url: link, hd: 1 }, timeout: 30000, headers: UA })).data,
    ];
    let lastErr;
    for (const run of tries) {
        try {
            const j = await run();
            if (j && j.code === 0 && j.data && (j.data.play || j.data.music)) {
                const d = j.data;
                return {
                    title: d.title || 'TikTok',
                    author: (d.author && (d.author.nickname || d.author.unique_id)) || '',
                    video: abs(d.hdplay || d.play, 'https://www.tikwm.com'),
                    audio: abs(d.music || (d.music_info && d.music_info.play), 'https://www.tikwm.com'),
                    music: d.music_info || {},
                };
            }
            lastErr = new Error((j && (j.msg || j.message)) || 'video nahi mili');
        } catch (e) { lastErr = e; console.error('[tiktok] source failed:', e.message); }
    }
    throw lastErr || new Error('TikTok se jawab nahi mila');
}

function getLink(q, m) {
    const qm = (m && m.quoted && m.quoted.message) || {};
    const quotedText = qm.conversation || (qm.extendedTextMessage && qm.extendedTextMessage.text) || '';
    const hit = [q, quotedText].map(t => String(t || '').match(TT_RE)).find(Boolean);
    return hit ? hit[0] : null;
}

cmd({
    pattern: "tiktok",
    alias: ["tt", "ttdl", "tiktokdl", "tiktokvideo"],
    desc: "TikTok video (no watermark) download",
    category: "download",
    react: "🎬",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const link = getLink(q, m);
        if (!link) return reply("❌ TikTok link do.\nExample: `.tiktok https://vt.tiktok.com/xxxx`");
        const t = await fetchTikTok(link);
        if (!t.video) throw new Error('video link nahi mila');
        await sendMedia(conn, from, 'video', t.video, {
            mimetype: 'video/mp4',
            caption: `🎬 *${t.title}*\n${t.author ? `👤 ${t.author}\n` : ''}\n> ${config.BOT_FOOTER}`,
        }, quotedOpts(from, mek));
    } catch (e) {
        console.error('tiktok error:', e.message);
        reply(`❌ TikTok video download nahi hui: ${e.message}`);
    }
});

cmd({
    pattern: "tiktokmp3",
    alias: ["ttmp3", "tta", "tiktokaudio", "ttaudio"],
    desc: "TikTok video ka audio (MP3) download",
    category: "download",
    react: "🎵",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        const link = getLink(q, m);
        if (!link) return reply("❌ TikTok link do.\nExample: `.tiktokmp3 https://vt.tiktok.com/xxxx`");
        const t = await fetchTikTok(link);
        const audio = t.audio || (t.music && t.music.play);
        if (!audio) throw new Error('audio link nahi mila');
        const name = (t.music.title || t.title || 'tiktok').replace(/[\\/:*?"<>|]/g, '').slice(0, 60);
        await sendMedia(conn, from, 'audio', audio, { mimetype: 'audio/mpeg', fileName: `${name}.mp3`, ptt: false }, quotedOpts(from, mek));
    } catch (e) {
        console.error('tiktokmp3 error:', e.message);
        reply(`❌ TikTok audio download nahi hui: ${e.message}`);
    }
});
