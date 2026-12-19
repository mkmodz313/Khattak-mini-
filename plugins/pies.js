// MK MODZ 313 - .pies <country>
// Country wise images (shizo API - jo original KnightBot mein bhi use hoti hai). API ko 3 baar try karta hai.
const { cmd } = require('../arslan');
const axios = require('axios');

const SHIZO = 'https://api.shizo.top/pies';
const VALID = ['india', 'malaysia', 'thailand', 'china', 'indonesia', 'japan', 'korea', 'vietnam'];
const UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', Accept: 'image/*,*/*' };

async function fetchPies(country) {
    let lastErr;
    for (let i = 1; i <= 3; i++) {
        try {
            const r = await axios.get(`${SHIZO}/${country}`, { params: { apikey: 'shizo' }, responseType: 'arraybuffer', timeout: 25000, headers: UA, maxRedirects: 5 });
            const ct = String(r.headers['content-type'] || '');
            if (ct.includes('image')) return Buffer.from(r.data);
            // kabhi JSON mein image ka link aata hai
            try {
                const j = JSON.parse(Buffer.from(r.data).toString('utf8'));
                const link = j.url || j.result || j.image || (j.data && (j.data.url || j.data.image));
                if (typeof link === 'string' && /^https?:/.test(link)) {
                    const img = await axios.get(link, { responseType: 'arraybuffer', timeout: 25000, headers: UA });
                    return Buffer.from(img.data);
                }
            } catch (_) {}
            lastErr = new Error(`API ne image nahi di (content-type: ${ct || 'none'})`);
        } catch (e) {
            lastErr = new Error(e.response ? `HTTP ${e.response.status}` : e.code || e.message);
        }
        console.error(`[pies] try ${i}/3 failed (${country}):`, lastErr.message);
        await new Promise(r => setTimeout(r, 1500));
    }
    throw lastErr;
}

cmd({
    pattern: "pies",
    alias: ["piesimg"],
    desc: "Country wise images: .pies <country>",
    category: "image",
    react: "🖼️",
    filename: __filename
}, async (conn, mek, m, { from, args, reply }) => {
    try {
        const sub = String(args[0] || '').toLowerCase();
        if (!sub) return reply(`Usage: .pies <country>\nCountries: ${VALID.join(', ')}`);
        if (!VALID.includes(sub))
            return reply(`❌ "${sub}" is API mein available nahi.\nAvailable: ${VALID.join(', ')}`);

        const image = await fetchPies(sub);
        await conn.sendMessage(from, { image, caption: `pies: ${sub}` }, from.endsWith('@newsletter') ? {} : { quoted: mek });
    } catch (e) {
        console.error('pies error:', e.message);
        reply(`❌ Image API se nahi aayi (${e.message}). Thori der baad dobara try karo.`);
    }
});
