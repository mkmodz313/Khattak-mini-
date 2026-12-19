// MK MODZ 313 - CONVERTER commands: .toimg  .tomp3  .tomp4  .url
const { cmd } = require('../arslan');
const axios = require('axios');
const config = require('../config');
const { getQuotedMedia, ffmpegConvert, extFromMime } = require('../lib/media');

const NEED_REPLY = (what) => `❌ ${what} ko *reply* karke command likho.`;

// ------------------------------------------------------------------ .toimg
cmd({
    pattern: "toimg",
    alias: ["toimage", "stickertoimg", "s2img"],
    desc: "Sticker ko image (PNG) mein convert karo",
    category: "convert",
    react: "🖼️",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await getQuotedMedia(m);
        if (!media) return reply(NEED_REPLY("Sticker"));
        if (media.type !== 'stickerMessage' && media.type !== 'imageMessage')
            return reply("❌ Sirf *sticker* ko image mein convert kar sakte hain.");

        let png;
        try {
            const sharp = require('sharp');
            png = await sharp(media.buffer, { animated: false }).png().toBuffer(); // animated ho to pehla frame
        } catch (e) {
            png = await ffmpegConvert(media.buffer, 'webp', 'png', ['-frames:v', '1']);
        }
        await conn.sendMessage(from, { image: png, caption: `> ${config.BOT_FOOTER}` }, { quoted: mek });
    } catch (e) {
        console.error('toimg error:', e);
        reply(`❌ Convert nahi ho saka: ${e.message}`);
    }
});

// ------------------------------------------------------------------ .tomp3
cmd({
    pattern: "tomp3",
    alias: ["toaudio"],
    desc: "Video / voice note ko MP3 mein convert karo",
    category: "convert",
    react: "🎵",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await getQuotedMedia(m);
        if (!media) return reply(NEED_REPLY("Video ya audio"));
        if (!['videoMessage', 'audioMessage', 'documentMessage'].includes(media.type))
            return reply("❌ Sirf *video / audio* ko MP3 mein convert kar sakte hain.");

        const inExt = extFromMime(media.mime, media.type === 'audioMessage' ? 'ogg' : 'mp4');
        const mp3 = await ffmpegConvert(media.buffer, inExt, 'mp3',
            ['-vn', '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2']);
        await conn.sendMessage(from, { audio: mp3, mimetype: 'audio/mpeg', ptt: false }, { quoted: mek });
    } catch (e) {
        console.error('tomp3 error:', e);
        reply(`❌ MP3 convert nahi ho saka: ${e.message}`);
    }
});

// ------------------------------------------------------------------ .tomp4
cmd({
    pattern: "tomp4",
    alias: ["tovideo", "mp4"],
    desc: "Video / GIF / sticker ko MP4 mein convert karo",
    category: "convert",
    react: "🎬",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await getQuotedMedia(m);
        if (!media) return reply(NEED_REPLY("Video, GIF ya sticker"));

        // WhatsApp-friendly H.264 + AAC, even width/height
        const vf = 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p';
        const enc = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];
        let mp4;

        if (media.type === 'stickerMessage' || media.type === 'imageMessage') {
            const sharp = require('sharp');
            if (media.type === 'stickerMessage' && media.animated) {
                // animated sticker: webp -> gif -> mp4
                const gif = await sharp(media.buffer, { animated: true }).gif().toBuffer();
                mp4 = await ffmpegConvert(gif, 'gif', 'mp4', ['-vf', vf, ...enc, '-an']);
            } else {
                // static sticker / image: 3 second clip
                const png = await sharp(media.buffer).png().toBuffer();
                mp4 = await ffmpegConvert(png, 'png', 'mp4',
                    ['-loop', '1', '-t', '3', '-r', '25', '-vf', vf, ...enc, '-an']);
            }
        } else if (media.type === 'videoMessage' || media.type === 'documentMessage') {
            const inExt = extFromMime(media.mime, 'mp4');
            mp4 = await ffmpegConvert(media.buffer, inExt, 'mp4',
                ['-vf', vf, ...enc, '-c:a', 'aac', '-b:a', '128k']);
        } else {
            return reply("❌ Sirf *video / GIF / sticker* ko MP4 mein convert kar sakte hain.");
        }

        await conn.sendMessage(from, { video: mp4, mimetype: 'video/mp4', caption: `> ${config.BOT_FOOTER}` }, { quoted: mek });
    } catch (e) {
        console.error('tomp4 error:', e);
        reply(`❌ MP4 convert nahi ho saka: ${e.message}`);
    }
});

// ------------------------------------------------------------------ .url
async function uploadCatbox(buffer, name, mime) {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', new Blob([buffer], { type: mime || 'application/octet-stream' }), name);
    const res = await axios.post('https://catbox.moe/user/api.php', form, { timeout: 120000, maxBodyLength: Infinity, maxContentLength: Infinity });
    const url = String(res.data || '').trim();
    if (!/^https?:\/\//.test(url)) throw new Error(url || 'catbox ne link nahi diya');
    return url;
}

async function uploadUguu(buffer, name, mime) {
    const form = new FormData();
    form.append('files[]', new Blob([buffer], { type: mime || 'application/octet-stream' }), name);
    const res = await axios.post('https://uguu.se/upload?output=json', form, { timeout: 120000, maxBodyLength: Infinity, maxContentLength: Infinity });
    const url = res.data && res.data.files && res.data.files[0] && res.data.files[0].url;
    if (!url) throw new Error('uguu ne link nahi diya');
    return url;
}

cmd({
    pattern: "url",
    alias: ["tourl", "upload", "imgurl"],
    desc: "Image / video / audio / file ka direct link banao",
    category: "convert",
    react: "🔗",
    filename: __filename
}, async (conn, mek, m, { from, reply }) => {
    try {
        const media = await getQuotedMedia(m);
        if (!media) return reply(NEED_REPLY("Image, video, audio ya file"));

        const mime = media.mime || 'application/octet-stream';
        const name = media.fileName || `mkmodz313-${Date.now()}.${extFromMime(mime, 'bin')}`;

        let link;
        try { link = await uploadCatbox(media.buffer, name, mime); }
        catch (e1) {
            console.error('catbox failed, trying uguu:', e1.message);
            link = await uploadUguu(media.buffer, name, mime);
        }

        const sizeKb = (media.buffer.length / 1024).toFixed(1);
        await conn.sendMessage(from, {
            text: `╭┈〔 *𝚄𝚁𝙻 𝚄𝙿𝙻𝙾𝙰𝙳𝙴𝙳* 〕\n> ┆𖤍╭────↯\n> ┃𖤍│➣ *Size:* ${sizeKb} KB\n> ┃𖤍│➣ *Type:* ${mime}\n> ┃𖤍│➣ *Link:* ${link}\n> ┆𖤍╰────↯\n\n> ${config.BOT_FOOTER}`
        }, { quoted: mek });
        await conn.sendMessage(from, { text: link }, { quoted: mek });
    } catch (e) {
        console.error('url error:', e);
        reply(`❌ Upload nahi ho saka: ${e.message}`);
    }
});
