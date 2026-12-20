// MK MODZ 313 - shared YouTube search + download (multi-source fallback chain)
const axios = require('axios');
const yts = require('yt-search');
const config = require('../config');
const { UA, findUrl } = require('./dlutils');

const QASIM = 'https://api.qasimdev.dpdns.org/api';
const QKEY = 'qasim-dev';
const YT_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/|v\/))([\w-]{11})/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// kuch APIs JSON se pehle whitespace bhejti hain - defensive parse
function parseBody(d) {
    if (d && typeof d === 'object') return d;
    const s = String(d || '').trim();
    const i = s.indexOf('{');
    if (i < 0) throw new Error('API ne JSON nahi diya');
    return JSON.parse(s.slice(i));
}
const get = async (url, params, timeout = 60000) =>
    parseBody((await axios.get(url, { params, timeout, headers: UA, transformResponse: d => d })).data);

// link ya naam -> { url, title, thumb, duration }
async function search(input) {
    const id = (String(input).match(YT_RE) || [])[1];
    if (id) {
        const url = `https://www.youtube.com/watch?v=${id}`;
        try { const v = await yts({ videoId: id }); if (v) return { url, title: v.title, thumb: v.thumbnail, duration: v.timestamp }; } catch (_) {}
        return { url, title: null, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, duration: null };
    }
    try {
        const b = await get(`${QASIM}/yts/searchVideos`, { apiKey: QKEY, query: input }, 20000);
        const v = b && b.data && b.data.videos && b.data.videos[0];
        if (v && v.url) return { url: v.url, title: v.title, thumb: v.thumbnail, duration: v.duration && (v.duration.timestamp || v.duration) };
    } catch (e) { console.error('[yt search] qasim failed:', e.message); }
    const r = await yts(input);
    const v = r && r.videos && r.videos[0];
    if (!v) throw new Error('YouTube par kuch nahi mila');
    return { url: v.url, title: v.title, thumb: v.thumbnail, duration: v.timestamp };
}

async function qasimYoutube(url, format) {
    let last;
    for (let i = 0; i < 3; i++) {
        try {
            const b = await get(`${QASIM}/youtube/download`, { apiKey: QKEY, url, format }, 90000);
            if (b && b.success === true && b.data) {
                const link = b.data.download || b.data.downloadUrl;
                if (link) return { link, title: b.data.title };
            }
            last = new Error('qasim youtube: ' + JSON.stringify(b).slice(0, 100));
        } catch (e) { last = e; }
        await sleep(3000);
    }
    throw last;
}
async function qasimLoader(url, format) {
    const b = await get(`${QASIM}/loaderto/download`, { apiKey: QKEY, url, format }, 90000);
    const d = b && b.data && (b.data.data || b.data);
    const link = d && (d.downloadUrl || d.download);
    if (link) return { link, title: d.title };
    throw new Error('qasim loaderto: ' + JSON.stringify(b).slice(0, 100));
}

async function firstOk(tries, label) {
    let last;
    for (const run of tries) {
        try { return await run(); }
        catch (e) { last = e; console.error(`[yt ${label}] source failed:`, e.message); }
    }
    throw new Error(`koi source kaam nahi kar raha (${last && last.message})`);
}

const audio = url => firstOk([
    () => qasimYoutube(url, 'mp3'),
    () => qasimLoader(url, 'mp3'),
    async () => {
        if (!config.RAPIDAPI_KEY) throw new Error('rapidapi key nahi');
        const r = await axios.get('https://yt-search-and-download-mp3.p.rapidapi.com/mp3', {
            params: { url }, timeout: 60000,
            headers: { 'x-rapidapi-host': 'yt-search-and-download-mp3.p.rapidapi.com', 'x-rapidapi-key': config.RAPIDAPI_KEY },
        });
        if (r.data && r.data.success && r.data.download) return { link: r.data.download, title: r.data.title };
        throw new Error('rapidapi: ' + JSON.stringify(r.data).slice(0, 100));
    },
    async () => { const r = await axios.get('https://arslan-apis-v2.vercel.app/download/ytmp3', { params: { url }, timeout: 60000 }); const l = findUrl(r.data && r.data.result); if (l) return { link: l, title: r.data.result.title }; throw new Error('arslan-api: link nahi'); },
    async () => { const r = await axios.get('https://api.giftedtech.my.id/api/download/ytmp3', { params: { apikey: 'gifted', url }, timeout: 60000 }); const l = findUrl(r.data && r.data.result); if (l) return { link: l, title: r.data.result.title }; throw new Error('gifted: link nahi'); },
], 'audio');

const video = url => firstOk([
    () => qasimYoutube(url, '720'),
    () => qasimLoader(url, '360'),
    async () => { const r = await axios.get('https://arslan-apis-v2.vercel.app/download/ytmp4', { params: { url }, timeout: 90000 }); const l = findUrl(r.data && r.data.result); if (l) return { link: l, title: r.data.result.title }; throw new Error('arslan-api: link nahi'); },
    async () => { const r = await axios.get('https://api.giftedtech.my.id/api/download/ytmp4', { params: { apikey: 'gifted', url }, timeout: 90000 }); const l = findUrl(r.data && r.data.result); if (l) return { link: l, title: r.data.result.title }; throw new Error('gifted: link nahi'); },
], 'video');

const safeName = t => String(t || 'youtube').replace(/[\\/:*?"<>|]/g, '').slice(0, 80);
module.exports = { search, audio, video, safeName };
