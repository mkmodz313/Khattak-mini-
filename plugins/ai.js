// MK MODZ 313 - AI chat: .ai .gpt .gemini <question>
const { cmd } = require('../arslan');
const axios = require('axios');
const config = require('../config');

function pickText(d) {
    if (!d) return null;
    if (typeof d === 'string') return d.trim() || null;
    for (const k of ['result', 'data', 'response', 'message', 'answer', 'text', 'content']) {
        const t = pickText(d[k]);
        if (t) return t;
    }
    return null;
}

// Ek ke baad ek providers try hote hain, jo pehle jawab de wahi use hota hai
const PROVIDERS = [
    ['gifted',      q => axios.get('https://api.giftedtech.my.id/api/ai/gpt4o', { params: { apikey: 'gifted', q }, timeout: 40000 })],
    ['siputzx',     q => axios.get('https://api.siputzx.my.id/api/ai/gpt3', { params: { prompt: 'You are a helpful WhatsApp assistant. Reply in the same language as the user.', content: q }, timeout: 40000 })],
    ['pollinations', q => axios.get(`https://text.pollinations.ai/${encodeURIComponent(q)}`, { params: { model: 'openai' }, timeout: 60000, responseType: 'text', transformResponse: r => r })],
];

cmd({
    pattern: "ai",
    alias: ["gpt", "gemini", "chatgpt"],
    desc: "AI se sawal poochho",
    category: "ai",
    react: "🤖",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply("Usage: `.ai <question>`\nExample: `.ai write a basic html page`");

        let answer = null;
        for (const [name, run] of PROVIDERS) {
            try {
                const res = await run(q);
                answer = pickText(res.data);
                if (answer) { console.log(`[ai] OK via ${name}`); break; }
            } catch (err) {
                console.log(`[ai] ${name} failed:`, err && err.message || err);
            }
        }
        if (!answer) return reply("❌ AI se jawab nahi mila. Thori der baad dobara try karo.");

        await conn.sendMessage(from, { text: answer }, from.endsWith('@newsletter') ? {} : { quoted: mek });
    } catch (e) {
        console.error('[ai]', e);
        reply("❌ Error aa gaya. Thori der baad dobara try karo.");
    }
});
