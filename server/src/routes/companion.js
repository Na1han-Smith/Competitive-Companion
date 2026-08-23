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

function slotFor(nowMin) {
    if (nowMin < 12 * 60) return 'morning';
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

const yesterdayOf = (today) =>
    new Date(Date.parse(`${today}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);

async function announceMissedResult(p, today) {
    const row = db.getDay(p.id, yesterdayOf(today));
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

/** Body: { participantId, limit? }. POST so the id stays out of nginx logs. */
router.post('/companion/history', requireParticipant, asyncRoute(async (req, res) => {
    const raw = Number(req.body?.limit);
    const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 200) : 50;
    await announceMissedResult(req.participant, sd.todayLocal()).catch(() => {});
    res.json({ messages: db.messageHistory(req.participant.id, limit).map(asFeedMessage) });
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
    const slot = slotFor(nowMin);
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

    const result = await generateCompanionMessage({
        group: p.study_group,
        slot,
        userSteps: row?.user_steps ?? 0,
        companionSteps: row?.companion_steps ?? 0,
        result: slot === 'evening' ? resultFor(row) : null,
        recentDays: recentDays(p.id, today),
        lowSteps,
        extra,
        history,
        userReply,
    });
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
