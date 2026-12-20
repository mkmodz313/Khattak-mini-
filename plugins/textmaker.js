// MK MODZ 313 - text effect logos: .metallic Nick  .neon Nick  ...
const { cmd } = require('../arslan');
const config = require('../config');

const E = 'https://en.ephoto360.com/';
const EFFECTS = {
    metallic:   E + 'impressive-decorative-3d-metal-text-effect-798.html',
    ice:        E + 'ice-text-effect-online-101.html',
    snow:       E + 'create-a-snow-3d-text-effect-free-online-621.html',
    impressive: E + 'create-3d-colorful-paint-text-effect-online-801.html',
    matrix:     E + 'matrix-text-effect-154.html',
    light:      E + 'light-text-effect-futuristic-technology-style-648.html',
    neon:       E + 'create-colorful-neon-light-text-effects-online-797.html',
    devil:      E + 'neon-devil-wings-text-effect-online-683.html',
    purple:     E + 'purple-text-effect-online-100.html',
    thunder:    E + 'thunder-text-effect-online-97.html',
    leaves:     E + 'green-brush-text-effect-typography-maker-online-153.html',
    '1917':     E + '1917-style-text-effect-523.html',
    arena:      E + 'create-cover-arena-of-valor-by-mastering-360.html',
    hacker:     E + 'create-anonymous-hacker-avatars-cyan-neon-677.html',
    sand:       E + 'write-names-and-messages-on-the-sand-online-582.html',
    blackpink:  E + 'create-a-blackpink-style-logo-with-members-signatures-810.html',
    glitch:     E + 'create-digital-glitch-text-effects-online-767.html',
    fire:       E + 'flame-lettering-effect-372.html',
};

for (const [type, url] of Object.entries(EFFECTS)) {
    cmd({
        pattern: type,
        desc: `${type} text effect logo`,
        category: "textmaker",
        react: "🎨",
        filename: __filename
    }, async (conn, mek, m, { from, q, reply }) => {
        try {
            if (!q) return reply(`Text likho.\nExample: .${type} Nick`);

            let mumaker;
            try { mumaker = require('mumaker'); }
            catch (_) { return reply('❌ `mumaker` package install nahi hai. `npm install` chalao.'); }

            const result = await mumaker.ephoto(url, q);
            if (!result || !result.image) throw new Error('API se image link nahi mila');

            await conn.sendMessage(from, {
                image: { url: result.image },
                caption: `🎨 *${type.toUpperCase()}*\n\n> ${config.BOT_FOOTER}`
            }, from.endsWith('@newsletter') ? {} : { quoted: mek });
        } catch (e) {
            console.error(`${type} textmaker error:`, e);
            reply(`❌ Logo nahi ban saka: ${e.message}`);
        }
    });
}
