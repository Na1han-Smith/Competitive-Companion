'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const db = require('../data/db');
const { recomputeCompanionSteps } = require('../companion/steps');
const { requireParticipant } = require('./middleware');
const router = Router();
const parseHourly = (raw) => {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
};

const withDayNumber = (r) => {
    if (!r) return null;
    const { user_hourly, companion_hourly, ...rest } = r;
    return {
        ...rest,
        day_number: sd.dayNumber(r.date_local),
        companion_hourly: parseHourly(companion_hourly),
    };
};

const clampSeconds = (v) => (Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);

const isValidHourly = (v) =>
    v == null ||
    (Array.isArray(v) &&
        v.length <= 24 &&
        v.every((n) => Number.isFinite(n) && n >= 0));

const applySync = db.transaction((participant, ordered, today, nowMin, usage) => {
    for (const d of ordered) {
        db.recordUserSteps(participant.id, d.date, d.steps, d.hourly ?? null);
    }
    // Fall back to today when nothing was sent.
    recomputeCompanionSteps(participant, ordered.length ? ordered[0].date : today, nowMin);
    if (usage) db.recordUsage(participant.id, today, usage);
});

/**
 * { participantId,
 * days: [{ date, steps, hourly? }],
 * scoreCheckin?,
 * secondsOnFeed? }
 */
router.post('/sync', requireParticipant, (req, res) => {
    const p = req.participant;
    const { days, scoreCheckin, secondsOnFeed } = req.body ?? {};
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
        if (!isValidHourly(d.hourly)) {
            return res.status(400).json({ error: `bad hourly steps for ${d.date}` });
        }
    }
    const ordered = [...days].sort((a, b) => a.date.localeCompare(b.date));
    const usage = (scoreCheckin || secondsOnFeed)
        ? {
            scoreCheckins: scoreCheckin ? 1 : 0,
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
        wins: db.getWins(p.id, today),
    });
});

module.exports = router;
