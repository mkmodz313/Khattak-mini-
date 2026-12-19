// MK MODZ 313 - downloader helpers
const axios = require('axios');

const UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' };

// kisi bhi API jawab mein se pehla download link dhoondo
function findUrl(obj, depth = 0) {
    if (!obj || depth > 4) return null;
    if (typeof obj === 'string') return /^https?:\/\//.test(obj) ? obj : null;
    const keys = ['download_url', 'downloadUrl', 'download', 'url', 'link', 'result', 'data', 'dl'];
    for (const k of keys) { const u = findUrl(obj[k], depth + 1); if (u) return u; }
    return null;
}

// Pehle URL se bhejo; WhatsApp na utha sake to khud download karke buffer bhejo
async function sendMedia(conn, jid, kind, url, extra, opts) {
    try {
        return await conn.sendMessage(jid, { [kind]: { url }, ...extra }, opts);
    } catch (e1) {
        console.error(`send ${kind} by url failed (${e1.message}), downloading...`);
        const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, headers: UA, maxContentLength: 100 * 1024 * 1024 });
        return await conn.sendMessage(jid, { [kind]: Buffer.from(r.data), ...extra }, opts);
    }
}

const quotedOpts = (from, mek) => (from.endsWith('@newsletter') ? {} : { quoted: mek });

module.exports = { UA, findUrl, sendMedia, quotedOpts };
