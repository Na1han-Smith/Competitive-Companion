'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const db = require('../data/db');
const { requireParticipant } = require('./middleware');
const router = Router();

const SCALE_IDS = ['d1', 'd2', 'd3', 'd4', 'd5', 'd6'];
const MAX_TEXT = 1000;

const isScale = (v) => Number.isInteger(v) && v >= 1 && v <= 7;
const asText = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, MAX_TEXT) : null);

/**
 * { participantId, date?, d1..d6: 1-7, d7?: string, d8?: string[], d9?: string }
 */
router.post('/reflection', requireParticipant, (req, res) => {
    const body = req.body ?? {};
    const date = body.date ?? sd.todayLocal();

    if (!sd.isValidDateString(date)) {
        return res.status(400).json({ error: `bad date: ${body.date}` });
    }
    if (!sd.isStudyDate(date)) {
        return res.status(400).json({ error: `${date} is outside the study window` });
    }
    if (sd.daysBetween(sd.todayLocal(), date) > 0) {
        return res.status(400).json({ error: `${date} is in the future` });
    }

    const answers = {};
    for (const id of SCALE_IDS) {
        if (!isScale(body[id])) {
            return res.status(400).json({ error: `${id} must be a whole number from 1 to 7` });
        }
        answers[id] = body[id];
    }

    const d8 = body.d8 ?? [];
    if (!Array.isArray(d8) || d8.some((o) => typeof o !== 'string')) {
        return res.status(400).json({ error: 'd8 must be an array of strings' });
    }

    answers.d7 = asText(body.d7);
    answers.d8 = d8.map((o) => o.trim()).filter(Boolean);
    answers.d9 = asText(body.d9);

    res.json({ reflection: db.saveReflection(req.participant.id, date, answers) });
});

/** { participantId, date? } — lets the app tell whether today is already done. */
router.post('/reflection/status', requireParticipant, (req, res) => {
    const date = req.body?.date ?? sd.todayLocal();
    if (!sd.isValidDateString(date)) {
        return res.status(400).json({ error: `bad date: ${date}` });
    }
    const reflection = db.getReflection(req.participant.id, date) ?? null;
    res.json({ date, submitted: reflection !== null, reflection });
});

module.exports = router;
