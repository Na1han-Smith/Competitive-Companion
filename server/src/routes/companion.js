'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const db = require('../data/db');
const { generateCompanionMessage } = require('../companion/message');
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

const asFeedMessage = (m) => ({
    id: m.id,
    sender: m.role,
    text: m.content,
    createdAt: new Date(m.created_at).toISOString(),
});

/** Body: { participantId, limit? }. POST so the id stays out of nginx logs. */
router.post('/companion/history', requireParticipant, (req, res) => {
    const raw = Number(req.body?.limit);
    const limit = Number.isFinite(raw) ? Math.min(Math.max(Math.trunc(raw), 1), 200) : 50;
    res.json({ messages: db.messageHistory(req.participant.id, limit).map(asFeedMessage) });
});

/**
 * Body: { participantId, timeOfDay?, userReply? }
 * Steps, group and history all come from the database, not the client.
 */
router.post('/companion/message', requireParticipant, asyncRoute(async (req, res) => {
    const p = req.participant;
    const { timeOfDay, userReply } = req.body ?? {};
    // Replying to the companion is a GC-only feature.
    if (userReply && p.study_group !== 'GC') {
        return res.status(403).json({ error: 'replies are not enabled for this group' });
    }
    const today = sd.todayLocal();
    if (!withinMessageLimit(p.id, today)) {
        return res.status(429).json({ error: 'daily message limit reached' });
    }
    const row = db.getDay(p.id, today);
    const history = db
        .recentMessages(p.id, 10)
        .map((m) => ({ sender: m.role, text: m.content }));
    let storedReply = null;
    if (userReply) {
        storedReply = db.addMessage(p.id, 'user', userReply);
        db.recordUsage(p.id, today, { messagesSent: 1 });
    }
    const result = await generateCompanionMessage({
        group: p.study_group,
        timeOfDay,
        userSteps: row?.user_steps ?? 0,
        companionSteps: row?.companion_steps ?? 0,
        history,
        userReply,
    });
    const stored = db.addMessage(p.id, 'companion', result.message);
    res.json({
        ...result,
        userMessage: storedReply ? asFeedMessage(storedReply) : null,
        companionMessage: asFeedMessage(stored),
    });
}));

module.exports = router;
