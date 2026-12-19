// MK MODZ 313 - .animu <type>  (nom poke cry kiss pat hug wink facepalm quote)
const { cmd } = require('../arslan');
const axios = require('axios');
const { ffmpegConvert } = require('../lib/media');

const WAIFU = 'https://api.waifu.pics/sfw';
const SRA = 'https://api.some-random-api.com/animu';
const SUPPORTED = ['nom', 'poke', 'cry', 'kiss', 'pat', 'hug', 'wink', 'facepalm', 'quote'];
const UA = { 'User-Agent': 'Mozilla/5.0' };

function normalize(t) {
    const l = String(t || '').toLowerCase();
    if (l === 'face-palm' || l === 'face_palm') return 'facepalm';
    if (l === 'animu-quote' || l === 'animuquote') return 'quote';
    return l;
}

// media link nikalo (waifu.pics pehle, phir some-random-api)
async function getLink(type) {
    if (type !== 'facepalm') {
        try {
            const r = await axios.get(`${WAIFU}/${type}`, { timeout: 15000, headers: UA });
            if (r.data && r.data.url) return r.data.url;
        } catch (_) {}
    }
    const r = await axios.get(`${SRA}/${type === 'facepalm' ? 'face-palm' : type}`, { timeout: 15000, headers: UA });
    return r.data && r.data.link;
}

async function getQuote() {
    try {
        const r = await axios.get('https://api.animechan.io/v1/quotes/random', { timeout: 15000, headers: UA });
        const d = r.data && r.data.data;
        if (d && d.content) return `"${d.content}"\n\n— ${d.character && d.character.name || 'Unknown'} (${d.anime && d.anime.name || 'Anime'})`;
    } catch (_) {}
    const r = await axios.get(`${SRA}/quote`, { timeout: 15000, headers: UA });
    const d = r.data || {};
    const text = d.sentence || d.quote;
    if (!text) throw new Error('quote nahi mila');
    return `"${text}"\n\n— ${d.characther || d.character || 'Unknown'} (${d.anime || 'Anime'})`;
}

// gif/image -> WhatsApp sticker (webp 512x512), size 500KB se kam rakhta hai
async function toSticker(buf, animated) {
    const vf = 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000' + (animated ? ',fps=12' : '');
    let out;
    for (const q of (animated ? [55, 35, 20] : [75])) {
        out = await ffmpegConvert(buf, animated ? 'gif' : 'jpg', 'webp',
            ['-vf', vf, '-c:v', 'libwebp', '-loop', '0', '-quality', String(q), '-compression_level', '6', '-an', '-vsync', '0']);
        if (out.length < 500 * 1024) break;
    }
    return out;
}

cmd({
    pattern: "animu",
    alias: ["anime", "animegif"],
    desc: "Anime stickers: .animu <type>",
    category: "anime",
    react: "🎌",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    const opts = from.endsWith('@newsletter') ? {} : { quoted: mek };
    try {
        const type = normalize(args[0]);
        if (!type) return reply(`Usage: .animu <type>\nTypes: ${SUPPORTED.join(', ')}`);
        if (!SUPPORTED.includes(type)) return reply(`❌ Unsupported type: ${type}\nTry: ${SUPPORTED.join(', ')}`);

        if (type === 'quote') return conn.sendMessage(from, { text: await getQuote() }, opts);

        const link = await getLink(type);
        if (!link) return reply('❌ Anime media nahi mila, dobara try karo.');

        const isGif = /\.gif($|\?)/i.test(link);
        try {
            const resp = await axios.get(link, { responseType: 'arraybuffer', timeout: 25000, headers: UA });
            const sticker = await toSticker(Buffer.from(resp.data), isGif);
            return await conn.sendMessage(from, { sticker }, opts);
        } catch (e) {
            console.error('animu sticker failed, sending image:', e.message);
            return await conn.sendMessage(from, { image: { url: link }, caption: `anime: ${type}` }, opts);
        }
    } catch (e) {
        console.error('animu error:', e);
        reply('❌ Animu laate waqt error aa gaya.');
    }
});
