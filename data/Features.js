const mongoose = require('mongoose');

// key: "antilink:<groupJid>" or "autoreact:<botNumber>"
const Feature = mongoose.model('Feature', new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    status: { type: Boolean, default: false },
    text: { type: String, default: '' }
}));

// Link warnings per group member
const Strike = mongoose.model('LinkStrike', new mongoose.Schema({
    group: String,
    user: String,
    count: { type: Number, default: 0 }
}));

// Contacts who already got the auto reply
const Greeted = mongoose.model('Greeted', new mongoose.Schema({
    bot: String,
    contact: String,
    at: Date
}));

const DEFAULT_REPLY = 'Assalam o Alaikum! 👋 Aap ka message mil gaya hai, jald jawab diya jayega.';
const REPEAT_AFTER = 14 * 24 * 60 * 60 * 1000; // same as WhatsApp Business

async function getText(key) {
    const data = await Feature.findOne({ key });
    return data?.text || '';
}

async function setText(key, text) {
    await Feature.findOneAndUpdate({ key }, { text }, { upsert: true });
}

async function addStrike(group, user) {
    const data = await Strike.findOneAndUpdate({ group, user }, { $inc: { count: 1 } }, { upsert: true, new: true });
    return data.count;
}

async function resetStrikes(group, user) {
    await Strike.deleteMany(user ? { group, user } : { group });
}

// Records the contact; true if it is new or was silent for 14 days
async function claimGreeting(bot, contact) {
    const old = await Greeted.findOneAndUpdate({ bot, contact }, { at: new Date() }, { upsert: true });
    return !old || Date.now() - old.at.getTime() > REPEAT_AFTER;
}

async function resetGreetings(bot) {
    await Greeted.deleteMany({ bot });
}

const cache = new Map();

async function getFeature(key) {
    if (cache.has(key)) return cache.get(key);
    try {
        const data = await Feature.findOne({ key });
        const status = data ? data.status : false;
        cache.set(key, status);
        return status;
    } catch (e) {
        console.error('Feature read failed:', e.message);
        return false;
    }
}

async function setFeature(key, status) {
    cache.set(key, status);
    try {
        await Feature.findOneAndUpdate({ key }, { status }, { upsert: true });
    } catch (e) {
        console.error('Feature save failed (kept until restart):', e.message);
    }
}

const Mute = mongoose.model('Mute', new mongoose.Schema({
    group: String,
    ids: [String],
    until: Number
}));
const muteCache = new Map(); // group -> list

async function getMutes(group) {
    if (!muteCache.has(group)) {
        const rows = await Mute.find({ group });
        muteCache.set(group, rows.map(r => ({ ids: [...r.ids], until: r.until })));
    }
    return muteCache.get(group).filter(r => r.until > Date.now());
}

async function clearMute(group, ids) {
    await Mute.deleteMany({ group, ids: { $in: ids } });
    muteCache.delete(group);
}

async function setMute(group, ids, until) {
    await clearMute(group, ids);
    await Mute.create({ group, ids, until });
    muteCache.delete(group);
}

module.exports = { getFeature, setFeature, getText, setText, addStrike, resetStrikes, claimGreeting, resetGreetings, getMutes, setMute, clearMute, DEFAULT_REPLY };
