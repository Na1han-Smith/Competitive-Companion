'use strict';

const { Router } = require('express');
const { randomUUID } = require('crypto');
const sd = require('../studyday');
const db = require('../data/db');
const { config } = require('../config');
const { normaliseNickname, isValidNickname } = require('../nickname');
const router = Router();

function groupForPassword(pw) {
    if (!pw) return null;
    const { GA, GB, GC } = config.groupPasswords;
    if (pw === GA) return 'GA';
    if (pw === GB) return 'GB';
    if (pw === GC) return 'GC';
    return null;
}

router.post('/enroll', (req, res) => {
    const group = groupForPassword(req.body?.groupPassword);
    if (!group) return res.status(401).json({ error: 'invalid group password' });

    const nickname = normaliseNickname(req.body?.nickname);
    if (!isValidNickname(nickname)) {
        return res.status(400).json({
            error: 'nickname must be 2-32 characters: letters, numbers or hyphens',
        });
    }

    // Re-entering the same code (reinstall, cleared storage) resumes the existing
    // participant, so their earlier days aren't orphaned under a new id.
    const existing = db.getParticipantByNickname(nickname);
    if (existing) {
        if (existing.study_group !== group) {
            return res.status(409).json({ error: 'nickname already used in another group' });
        }
        return res.json({
            participantId: existing.id,
            nickname,
            group,
            startDate: sd.STUDY_START_DATE,
            studyDays: sd.STUDY_DAYS,
            resumed: true,
        });
    }

    const reported = Number(req.body?.baselineSteps);
    const baselineSteps =
        Number.isFinite(reported) && reported > 0 ? Math.min(40000, Math.round(reported)) : null;

    const id = randomUUID(); // anonymous, no PII
    db.createParticipant(id, nickname, group, baselineSteps);

    res.json({
        participantId: id,
        nickname,
        group,
        startDate: sd.STUDY_START_DATE,
        studyDays: sd.STUDY_DAYS,
        resumed: false,
    });
});

module.exports = router;
