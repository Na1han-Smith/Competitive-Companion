'use strict';

const { computeCompanion } = require('./pacing');
const sd = require('../studyday');
const db = require('../data/db');

/**
 * Rewrite companion_steps for every logged date from fromDate onward.
 * GB/GC caps depend on earlier days, so a revised past total ripples forward.
 * Days with user_steps of 0 are skipped — that means "not synced", not "walked nothing".
 */
function recomputeCompanionSteps(participant, fromDate, nowMin) {
    const log = db.getDayLog(participant.id);
    for (const row of log) {
        if (row.date_local < fromDate) continue;
        if (row.user_steps <= 0) continue;

        const priorDailyTotals = log
            .filter((r) => r.date_local < row.date_local && r.user_steps > 0)
            .map((r) => r.user_steps);
        const { companionSteps } = computeCompanion({
            group: participant.study_group,
            participantId: participant.id,
            dayNumber: sd.dayNumber(row.date_local),
            userSteps: row.user_steps,
            nowMin,
            priorDailyTotals,
            isComplete: sd.isComplete(row.date_local),
        });
        db.recordCompanionSteps(participant.id, row.date_local, companionSteps);
    }
}

module.exports = { recomputeCompanionSteps };
