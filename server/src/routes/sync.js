'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const db = require('../data/db');
const { recomputeCompanionSteps } = require('../companion/steps');
const { requireParticipant } = require('./middleware');
const router = Router();
const withDayNumber = (r) => (r ? { ...r, day_number: sd.dayNumber(r.date_local) } : null);
const clampSeconds = (v) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

const applySync = db.transaction((participant, ordered, today, nowMin, usage) => {
    for (const d of ordered) {
        db.recordUserSteps(participant.id, d.date, d.steps);
    }
    // Fall back to today when nothing was sent.
    recomputeCompanionSteps(participant, ordered.length ? ordered[0].date : today, nowMin);
    if (usage) db.recordUsage(participant.id, today, usage);
});

/**
 * { participantId,
 * days: [{ date, steps }],
 * appOpen?,
 * secondsOnApp?,
 * secondsOnFeed? }
 */
router.post('/sync', requireParticipant, (req, res) => {
    const p = req.participant;
    const { days, appOpen, secondsOnApp, secondsOnFeed } = req.body ?? {};
    if (!Array.isArray(days)) {
        return res.status(400).json({ error: 'days must be an array' });
    }
    const today = sd.todayLocal();
    const nowMin = sd.minutesNowLocal();
    for (const d of days) {
        if (!sd.isValidDateString(d?.date)) {
            return res.status(400).json({ error: `bad date: ${d?.date}` });
        }
        if (!Number.isFinite(d?.steps) || d.steps < 0) {
            return res.status(400).json({ error: `bad steps for ${d.date}` });
        }
        if (!sd.isStudyDate(d.date)) {
            return res.status(400).json({ error: `${d.date} is outside the study window` });
        }
        if (sd.daysBetween(today, d.date) > 0) {
            return res.status(400).json({ error: `${d.date} is in the future` });
        }
    }
    const ordered = [...days].sort((a, b) => a.date.localeCompare(b.date));
    const usage = (appOpen || secondsOnApp || secondsOnFeed)
        ? {
            appOpens: appOpen ? 1 : 0,
            secondsOnApp: clampSeconds(secondsOnApp),
            secondsOnFeed: clampSeconds(secondsOnFeed),
        }
        : null;
    applySync(p, ordered, today, nowMin, usage);
    res.json({
        nickname: p.nickname,
        startDate: sd.STUDY_START_DATE,
        studyDays: sd.STUDY_DAYS,
        today: withDayNumber(db.getDay(p.id, today)),
        days: db.getDayLog(p.id).map(withDayNumber),
    });
});

module.exports = router;
