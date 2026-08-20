'use strict';

const {
    computeCompanion,
    applyLock,
    reconcileTotal,
    RESULT_LOCK_MIN,
} = require('./pacing');
const sd = require('../studyday');
const db = require('../data/db');

function parseHourly(raw) {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

/**
 * Rewrite companion_steps for every logged date from fromDate onward.
 * GB/GC baselines depend on earlier days, so a revised past total ripples forward.
 * Days with user_steps of 0 are skipped — that means "not synced", not "walked nothing".
 */
function recomputeCompanionSteps(participant, fromDate, nowMin) {
    const log = db.getDayLog(participant.id);
    const today = sd.todayLocal();
    for (const row of log) {
        if (row.date_local < fromDate) continue;
        if (row.user_steps <= 0) continue;

        const earlier = log.filter((r) => r.date_local < row.date_local && r.user_steps > 0);
        const priorDailyTotals = earlier.map((r) => r.user_steps);
        const priorHourly = earlier.map((r) => parseHourly(r.user_hourly)).filter(Boolean);

        const { companionSteps, hourly } = computeCompanion({
            group: participant.study_group,
            participantId: participant.id,
            dayNumber: sd.dayNumber(row.date_local),
            dateLocal: row.date_local,
            userSteps: row.user_steps,
            userHourly: parseHourly(row.user_hourly),
            nowMin,
            priorDailyTotals,
            priorHourly,
            startingLevel: participant.baseline_steps,
            isComplete: sd.isComplete(row.date_local),
        });

        let lock = { userSteps: row.locked_user_steps, companionSteps: row.locked_companion_steps };
        if (lock.userSteps == null && row.date_local === today && nowMin >= RESULT_LOCK_MIN) {
            db.lockResult(participant.id, row.date_local, row.user_steps, companionSteps);
            lock = { userSteps: row.user_steps, companionSteps };
        }

        const final = applyLock(companionSteps, row.user_steps, lock);
        db.recordCompanionSteps(
            participant.id,
            row.date_local,
            final,
            final === companionSteps ? hourly : reconcileTotal(hourly, final)
        );
    }
}

module.exports = { recomputeCompanionSteps };
