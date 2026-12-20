// MK MODZ 313 - media helpers (download + ffmpeg) used by the converter commands
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

const MEDIA_TYPES = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];

function ffmpegBin() {
    try { return require('@ffmpeg-installer/ffmpeg').path; } catch (e) { return 'ffmpeg'; }
}

// viewOnce / ephemeral / caption wrappers hata ke asli message nikalo
function unwrap(message) {
    let msg = message || {};
    for (let i = 0; i < 5; i++) {
        const inner = msg.viewOnceMessageV2?.message || msg.viewOnceMessageV2Extension?.message
            || msg.viewOnceMessage?.message || msg.ephemeralMessage?.message
            || msg.documentWithCaptionMessage?.message;
        if (!inner) break;
        msg = inner;
    }
    return msg;
}

// Quoted message se media nikalta hai -> { buffer, type, mime } ya null
async function getQuotedMedia(m) {
    const message = m && m.quoted && m.quoted.message;
    if (!message) return null;
    const msg = unwrap(message);
    const type = MEDIA_TYPES.find(t => msg[t]);
    if (!type) return null;
    const node = msg[type];
    const stream = await downloadContentFromMessage(node, type.replace('Message', ''));
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return {
        buffer: Buffer.concat(chunks),
        type,
        mime: node.mimetype || '',
        animated: !!node.isAnimated,
        fileName: node.fileName || '',
    };
}

function tmpFile(ext) {
    return path.join(os.tmpdir(), `mkmodz-${crypto.randomBytes(6).toString('hex')}.${ext}`);
}

// ffmpeg chalao: input buffer -> output buffer
function ffmpegConvert(inputBuffer, inExt, outExt, args) {
    const input = tmpFile(inExt);
    const output = tmpFile(outExt);
    fs.writeFileSync(input, inputBuffer);
    return new Promise((resolve, reject) => {
        execFile(ffmpegBin(), ['-y', '-i', input, ...args, output], { timeout: 180000, maxBuffer: 1024 * 1024 * 20 }, (err, _so, stderr) => {
            const cleanup = () => { for (const f of [input, output]) try { fs.unlinkSync(f); } catch (_) {} };
            if (err) { cleanup(); return reject(new Error(String(stderr || err.message).split('\n').slice(-4).join(' ').trim())); }
            try { const out = fs.readFileSync(output); cleanup(); resolve(out); }
            catch (e) { cleanup(); reject(e); }
        });
    });
}

function extFromMime(mime, fallback = 'bin') {
    const map = {
        'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif',
        'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/webm': 'webm', 'video/quicktime': 'mov',
        'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/aac': 'aac', 'audio/wav': 'wav',
        'application/pdf': 'pdf',
    };
    const clean = String(mime || '').split(';')[0].trim().toLowerCase();
    return map[clean] || fallback;
}

module.exports = { getQuotedMedia, ffmpegConvert, extFromMime, unwrap };
