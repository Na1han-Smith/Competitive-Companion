'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const db = require('../data/db');
const { generateCompanionMessage } = require('../companion/message');
const { RESULT_LOCK_MIN } = require('../companion/pacing');
const { asyncRoute, requireParticipant } = require('./middleware');
const { config } = require('../config');
const router = Router();
const MAX_MESSAGES_PER_DAY = config.maxMessagesPerDay;
const messageCounts = new Map();

function withinMessageLimit(participantId, today) {
    const seen = messageCounts.get(participantId);
    if (!seen || seen.date !== today) {
        messageCounts.set(participantId, { date: today, count: 1 });
        return true;
    }
    if (seen.count >= MAX_MESSAGES_PER_DAY) return false;
    seen.count += 1;
    return true;
}

const MORNING_MIN = 6 * 60;
const SLOT_MIDDAY_MIN = 12 * 60;
const MIDDAY_MIN = 14 * 60;

function morningUnlock(participantId, date) {
    let h = 0;
    const key = `${participantId}:${date}`;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
    return MORNING_MIN + (Math.abs(h) % 61);
}

function slotFor(nowMin, participantId, today) {
    if (nowMin < morningUnlock(participantId, today)) return null;
    if (nowMin < SLOT_MIDDAY_MIN) return 'morning';
    if (nowMin < RESULT_LOCK_MIN) return 'midday';
    return 'evening';
}

const LOW_STEPS = 1500;
const EXTRA_KINDS = ['joke', 'fact'];
const EXTRA_CHANCE = 0.2;

function recentDays(participantId, today) {
    return db
        .getDayLog(participantId)
        .filter((r) => r.date_local < today && r.user_steps > 0)
        .slice(-3);
}

function resultFor(row) {
    const user = row?.user_steps ?? 0;
    const companion = row?.companion_steps ?? 0;
    if (user > companion) return 'user';
    if (companion > user) return 'companion';
    return 'tie';
}

const asFeedMessage = (m) => ({
    id: m.id,
    sender: m.role,
    text: m.content,
    createdAt: new Date(m.created_at).toISOString(),
});

const shiftDay = (date, days) =>
    new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

function nextSlot(today, nowMin) {
    if (nowMin < MIDDAY_MIN) return { date: today, slot: 'midday' };
    return { date: shiftDay(today, 1), slot: 'midday' };
}

async function announceMissedResult(p, today) {
    const row = db.getDay(p.id, shiftDay(today, -1));
    if (!row || row.user_steps <= 0 || row.results_message) return;
    const result = await generateCompanionMessage({
        group: p.study_group,
        slot: 'missed',
        userSteps: row.user_steps,
        companionSteps: row.companion_steps,
        result: resultFor(row),
        recentDays: recentDays(p.id, row.date_local),
        history: [],
    });
    db.saveResultsMessage(p.id, row.date_local, result.message);
    db.addMessage(p.id, 'companion', result.message);
}

function deliverNotifiedMessages(p, today, nowMin) {
    db.clearPendingBefore(p.id, today);
    if (nowMin < MIDDAY_MIN || slotFor(nowMin, p.id, today) === 'midday') return;
    const pending = db.getPending(p.id, today, 'midday');
    if (!pending) return;
    db.clearPending(p.id, today, 'midday');
    db.addMessage(p.id, 'companion', pending.content);
}

/** Body: { participantId, limit? }. POST so the id stays out of nginx logs. */
router.post('/companion/history', requireParticipant, asyncRoute(async (req, res) => {
    const raw = Number(req.body?.limit);
    const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 200) : 50;
    const today = sd.todayLocal();
    await announceMissedResult(req.participant, today).catch(() => {});
    deliverNotifiedMessages(req.participant, today, sd.minutesNowLocal());
    res.json({ messages: db.messageHistory(req.participant.id, limit).map(asFeedMessage) });
}));

/**
 * Body: { participantId }. The next scheduled message, written now so the device can
 * put its actual text in the notification. Generated once, then handed back unchanged.
 */
router.post('/companion/next', requireParticipant, asyncRoute(async (req, res) => {
    const p = req.participant;
    const today = sd.todayLocal();
    const { date, slot } = nextSlot(today, sd.minutesNowLocal());
    if (!sd.isStudyDate(date)) return res.json({ date, slot, text: null });
    const existing = db.getPending(p.id, date, slot);
    if (existing) return res.json({ date, slot, text: existing.content });
    const result = await generateCompanionMessage({
        group: p.study_group,
        slot,
        ahead: true,
        recentDays: recentDays(p.id, today),
        history: db.recentMessages(p.id, 6).map((m) => ({ sender: m.role, text: m.content })),
    });
    db.savePending(p.id, date, slot, result.message, result.replies);
    res.json({ date, slot, text: result.message });
}));

/**
 * Body: { participantId, userReply? }
 * Steps, group, history and the time slot all come from the server, not the client.
 */
router.post('/companion/message', requireParticipant, asyncRoute(async (req, res) => {
    const p = req.participant;
    const { userReply } = req.body ?? {};
    // Replying to the companion is a GC-only feature.
    if (userReply && p.study_group !== 'GC') {
        return res.status(403).json({ error: 'replies are not enabled for this group' });
    }
    const today = sd.todayLocal();
    if (!withinMessageLimit(p.id, today)) {
        return res.status(429).json({ error: 'daily message limit reached' });
    }
    const row = db.getDay(p.id, today);
    const nowMin = sd.minutesNowLocal();
    const slot = slotFor(nowMin, p.id, today);
    if (!slot) return res.status(409).json({ error: 'no message yet today' });
    const history = db
        .recentMessages(p.id, 10)
        .map((m) => ({ sender: m.role, text: m.content }));
    let storedReply = null;
    if (userReply) {
        storedReply = db.addMessage(p.id, 'user', userReply);
        db.recordUsage(p.id, today, { messagesSent: 1 });
    }
    const lowSteps =
        !userReply && slot === 'midday' && Boolean(row) && !row.nudged
        && row.user_steps < LOW_STEPS;
    if (lowSteps) db.markNudged(p.id, today);

    const extra =
        userReply && p.study_group === 'GC' && Math.random() < EXTRA_CHANCE
            ? EXTRA_KINDS[Math.floor(Math.random() * EXTRA_KINDS.length)]
            : null;

    const pending = !userReply && (slot === 'morning' || slot === 'midday')
        ? db.getPending(p.id, today, slot)
        : null;
    if (pending) db.clearPending(p.id, today, slot);

    const context = {
        group: p.study_group,
        slot,
        userSteps: row?.user_steps ?? 0,
        companionSteps: row?.companion_steps ?? 0,
        result: slot === 'evening' ? resultFor(row) : null,
        recentDays: recentDays(p.id, today),
        history,
    };

    const base = pending
        ? { message: pending.content, second: null, replies: pending.replies ?? [], source: 'pending' }
        : await generateCompanionMessage({ ...context, extra, userReply });

    const nudge = lowSteps
        ? await generateCompanionMessage({ ...context, lowSteps: true })
        : null;

    const result = { ...base, second: base.second ?? (nudge ? nudge.message : null) };
    const stored = db.addMessage(p.id, 'companion', result.message);
    if (slot === 'evening') db.saveResultsMessage(p.id, today, result.message);
    const storedSecond = result.second ? db.addMessage(p.id, 'companion', result.second) : null;
    res.json({
        ...result,
        userMessage: storedReply ? asFeedMessage(storedReply) : null,
        companionMessage: asFeedMessage(stored),
        extraMessage: storedSecond ? asFeedMessage(storedSecond) : null,
    });
}));

router.post('/companion/results', requireParticipant, asyncRoute(async (req, res) => {
    const p = req.participant;
    const today = sd.todayLocal();
    if (sd.minutesNowLocal() < RESULT_LOCK_MIN) {
        return res.status(409).json({ error: 'results are not final yet' });
    }
    const existing = db.getResultsMessage(p.id, today);
    if (existing) return res.json({ message: existing });

    const row = db.getDay(p.id, today);
    const result = await generateCompanionMessage({
        group: p.study_group,
        slot: 'results',
        userSteps: row?.user_steps ?? 0,
        companionSteps: row?.companion_steps ?? 0,
        result: resultFor(row),
        recentDays: recentDays(p.id, today),
        history: [],
    });
    db.saveResultsMessage(p.id, today, result.message);
    res.json({ message: db.getResultsMessage(p.id, today) ?? result.message });
}));

module.exports = router;
