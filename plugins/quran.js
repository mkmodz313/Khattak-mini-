// MK MODZ 313 - .quran <surah naam ya number>  -> Sheikh Abdur Rahman As-Sudais ki awaaz mein poori surah
const { cmd } = require('../arslan');
const axios = require('axios');
const config = require('../config');

const SURAHS = ["Al-Fatihah","Al-Baqarah","Aal-E-Imran","An-Nisa","Al-Ma'idah","Al-An'am","Al-A'raf","Al-Anfal","At-Tawbah","Yunus","Hud","Yusuf","Ar-Ra'd","Ibrahim","Al-Hijr","An-Nahl","Al-Isra","Al-Kahf","Maryam","Ta-Ha","Al-Anbiya","Al-Hajj","Al-Mu'minun","An-Nur","Al-Furqan","Ash-Shu'ara","An-Naml","Al-Qasas","Al-Ankabut","Ar-Rum","Luqman","As-Sajdah","Al-Ahzab","Saba","Fatir","Ya-Sin","As-Saffat","Sad","Az-Zumar","Ghafir","Fussilat","Ash-Shura","Az-Zukhruf","Ad-Dukhan","Al-Jathiyah","Al-Ahqaf","Muhammad","Al-Fath","Al-Hujurat","Qaf","Adh-Dhariyat","At-Tur","An-Najm","Al-Qamar","Ar-Rahman","Al-Waqi'ah","Al-Hadid","Al-Mujadila","Al-Hashr","Al-Mumtahanah","As-Saff","Al-Jumu'ah","Al-Munafiqun","At-Taghabun","At-Talaq","At-Tahrim","Al-Mulk","Al-Qalam","Al-Haqqah","Al-Ma'arij","Nuh","Al-Jinn","Al-Muzzammil","Al-Muddaththir","Al-Qiyamah","Al-Insan","Al-Mursalat","An-Naba","An-Nazi'at","Abasa","At-Takwir","Al-Infitar","Al-Mutaffifin","Al-Inshiqaq","Al-Buruj","At-Tariq","Al-A'la","Al-Ghashiyah","Al-Fajr","Al-Balad","Ash-Shams","Al-Layl","Ad-Duha","Ash-Sharh","At-Tin","Al-Alaq","Al-Qadr","Al-Bayyinah","Az-Zalzalah","Al-Adiyat","Al-Qari'ah","At-Takathur","Al-Asr","Al-Humazah","Al-Fil","Quraysh","Al-Ma'un","Al-Kawthar","Al-Kafirun","An-Nasr","Al-Masad","Al-Ikhlas","Al-Falaq","An-Nas"];

// aam spellings
const EXTRA = { fatiha: 1, fateha: 1, baqara: 2, baqarah: 2, imran: 3, aleimran: 3, nisa: 4, maida: 5, maidah: 5, anam: 6, araf: 7, anfal: 8, tauba: 9, taubah: 9, tawba: 9, yaseen: 36, yasin: 36, yasseen: 36, kahf: 18, kahaf: 18, rahman: 55, rehman: 55, waqia: 56, waqiah: 56, mulk: 67, muzammil: 73, ikhlas: 112, falaq: 113, nas: 114, naas: 114, kausar: 108, kawsar: 108, kafirun: 109, kafiroon: 109, asr: 103, fil: 105, quraish: 106, qureish: 106, maun: 107, lahab: 111, masad: 111, nasr: 110, takasur: 102, zalzala: 99, qadr: 97, duha: 93, zuha: 93, sharh: 94, alam: 94, tin: 95, alaq: 96, qariah: 101, humaza: 104, jumua: 62, jumah: 62, sajda: 32, sajdah: 32, ahzab: 33, hujurat: 49, qaf: 50, najm: 53, qamar: 54, hadid: 57, hashr: 59, talaq: 65, tahrim: 66, qalam: 68, haqqa: 69, jinn: 72, qiyamah: 75, qiyama: 75, insan: 76, dahr: 76, naba: 78, abasa: 80, takwir: 81, infitar: 82, buruj: 85, tariq: 86, ala: 87, ghashiya: 88, fajr: 89, balad: 90, shams: 91, layl: 92, lail: 92 };

const norm = s => String(s || '').toLowerCase().replace(/^surah|^surat|^sura\b/, '').replace(/[^a-z0-9]/g, '');
const strip = s => norm(s).replace(/^(aal|alal|al|an|at|ar|as|ash|az|ad|adh)(?=.{3,})/, '');

function lev(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
}

function findSurah(input) {
    const raw = String(input || '').trim();
    if (/^\d{1,3}$/.test(raw)) { const n = +raw; return n >= 1 && n <= 114 ? n : null; }
    const q = norm(raw), s = strip(raw);
    if (!q) return null;
    if (EXTRA[q]) return EXTRA[q];
    let best = null, bestScore = 99;
    SURAHS.forEach((name, i) => {
        const full = norm(name), core = strip(name);
        if (q === full || s === core) { best = i + 1; bestScore = -1; return; }
        if (bestScore >= 0) {
            const score = Math.min(lev(s, core), lev(q, full));
            if (score < bestScore) { bestScore = score; best = i + 1; }
        }
    });
    return bestScore <= Math.max(1, Math.floor(s.length / 4)) ? best : null;
}

const pad = n => String(n).padStart(3, '0');
// Sheikh Abdur Rahman As-Sudais - teen alag servers (ek na chale to doosra)
const sources = n => [
    `https://server11.mp3quran.net/sds/${pad(n)}.mp3`,
    `https://download.quranicaudio.com/quran/abdurrahmaan_as-sudays/${pad(n)}.mp3`,
    `https://cdn.islamic.network/quran/audio-surah/128/ar.abdurrahmaansudais/${n}.mp3`,
];

async function probe(url) {
    try {
        const r = await axios.head(url, { timeout: 15000, validateStatus: () => true, maxRedirects: 5 });
        if (r.status >= 200 && r.status < 300) return { ok: true, size: Number(r.headers['content-length'] || 0) };
    } catch (_) {}
    return { ok: false, size: 0 };
}

function listText() {
    const rows = SURAHS.map((n, i) => `> ┃𖤍│➣ ${i + 1}. ${n}`).join('\n');
    return `╭┈〔 *QURAN MENU* 〕\n> ┆𖤍╭────↯\n> ┃𖤍│  → *\`SURAH LIST\`*\n${rows}\n> ┆𖤍╰────↯\n\n*Use:* .quran <surah naam ya number>\n*Example:* .quran yaseen  |  .quran 36\n\n> ${config.BOT_FOOTER}`;
}

cmd({
    pattern: "quran",
    alias: ["surah", "surat", "sudais", "quranaudio"],
    desc: "Qari Sudais ki awaaz mein surah: .quran <surah>",
    category: "islamic",
    react: "🕋",
    filename: __filename
}, async (conn, mek, m, { from, q, reply }) => {
    try {
        if (!q) return reply(listText());
        const n = findSurah(q);
        if (!n) return reply(`❌ Surah "${q}" nahi mili.\n\nNaam ya number (1-114) likho.\nExample: .quran kahf | .quran 18\n\nPoori list: .quran`);

        const opts = from.endsWith('@newsletter') ? {} : { quoted: mek };
        let url = null, size = 0;
        for (const u of sources(n)) {
            const p = await probe(u);
            if (p.ok) { url = u; size = p.size; break; }
        }
        if (!url) url = sources(n)[0];   // HEAD block ho to bhi pehla server try karo

        const mb = size ? ` (${(size / 1048576).toFixed(1)} MB)` : '';
        await reply(`🕋 *Surah ${SURAHS[n - 1]}* (${n})\n🎙️ Qari: Sheikh Abdur Rahman As-Sudais${mb}\n⏳ Bhej raha hoon...`);

        const fileName = `${pad(n)} - ${SURAHS[n - 1]} - Sudais.mp3`;
        // bohat lambi surah (jaise Baqarah) document ke taur par bhejte hain
        if (size > 60 * 1048576)
            await conn.sendMessage(from, { document: { url }, mimetype: 'audio/mpeg', fileName }, opts);
        else
            await conn.sendMessage(from, { audio: { url }, mimetype: 'audio/mpeg', fileName, ptt: false }, opts);
    } catch (e) {
        console.error('quran error:', e.message);
        reply('❌ Surah bhejne mein masla aaya. Thori der baad dobara try karo.');
    }
});
