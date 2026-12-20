const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const ASSETS = path.join(__dirname, '..', 'assets');

function ffmpegPath() {
    try { return require('@ffmpeg-installer/ffmpeg').path; } catch (e) { return 'ffmpeg'; }
}

// WhatsApp voice notes must be ogg/opus
function toVoice(file) {
    const out = path.join(os.tmpdir(), `voice-${process.pid}-${Date.now()}.ogg`);
    return new Promise((resolve, reject) => {
        execFile(ffmpegPath(), ['-y', '-i', file, '-vn', '-c:a', 'libopus', '-ac', '1', '-ar', '48000', out], (err) => {
            if (err) return reject(err);
            const data = fs.readFileSync(out);
            fs.unlinkSync(out);
            resolve(data);
        });
    });
}

// Sends assets/<name> if it exists. voice=true sends it as a voice note
async function sendAudio(conn, jid, name, voice = false) {
    const file = path.join(ASSETS, name);
    if (!fs.existsSync(file)) return;
    if (voice) {
        try {
            return await conn.sendMessage(jid, { audio: await toVoice(file), mimetype: 'audio/ogg; codecs=opus', ptt: true });
        } catch (e) {
            console.error('Voice convert failed, sending mp3:', e.message);
        }
    }
    await conn.sendMessage(jid, { audio: fs.readFileSync(file), mimetype: 'audio/mpeg' });
}

module.exports = { sendAudio };
