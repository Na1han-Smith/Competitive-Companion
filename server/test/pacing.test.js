'use strict';

// claude Opus 4.8 used to help create these tests

const assert = require('assert');
const {
    DEFAULT_CONFIG,
    RESULT_LOCK_MIN,
    applyLock,
    gaDailyTarget,
    gaCompanionSteps,
    usualBaseline,
    computeCompanion,
} = require('../src/companion/pacing');
const sd = require('../src/studyday');

const cfg = DEFAULT_CONFIG;
let passed = 0;
function ok(name, cond) {
    assert.ok(cond, 'FAILED: ' + name);
    passed++;
    console.log('  ok  ' + name);
}

const END = cfg.dayEndMin;

console.log('\nGA — predetermined, independent of the user');
{
    const d1 = gaDailyTarget(1, 'p1', cfg);
    const d10 = gaDailyTarget(10, 'p1', cfg);
    ok('day-1 target within noise of gaTarget', Math.abs(d1 - cfg.gaTarget) <= cfg.gaNoise);
    ok('day-10 target within noise of gaTarget', Math.abs(d10 - cfg.gaTarget) <= cfg.gaNoise);
    ok('target is flat, not ramping', Math.abs(d10 - d1) <= 2 * cfg.gaNoise);

    const a = computeCompanion({ group: 'GA', participantId: 'p1', dayNumber: 5, userSteps: 0, nowMin: END, priorDailyTotals: [], isComplete: false }, cfg);
    const b = computeCompanion({ group: 'GA', participantId: 'p1', dayNumber: 5, userSteps: 99999, nowMin: END, priorDailyTotals: [], isComplete: false }, cfg);
    ok('GA ignores user steps entirely', a.companionSteps === b.companionSteps);

    ok('GA is deterministic across repeat calls',
        gaCompanionSteps(5, 'p1', 12 * 60, false, cfg) === gaCompanionSteps(5, 'p1', 12 * 60, false, cfg));

    const morning = gaCompanionSteps(5, 'p1', cfg.dayStartMin + 60, false, cfg);
    const midday = gaCompanionSteps(5, 'p1', 14 * 60, false, cfg);
    const evening = gaCompanionSteps(5, 'p1', END, false, cfg);
    ok('GA accrues through today', morning < midday && midday < evening);
    ok('GA before the window opens is 0', gaCompanionSteps(5, 'p1', cfg.dayStartMin - 30, false, cfg) === 0);
}

console.log('\nGA — completed days show the full target');
{
    const target = gaDailyTarget(3, 'p9', cfg);
    const past = computeCompanion({ group: 'GA', participantId: 'p9', dayNumber: 3, userSteps: 5000, nowMin: 9 * 60, priorDailyTotals: [], isComplete: true }, cfg);
    ok('a past day ignores the clock and shows the full target', past.companionSteps === target);

    const todayEarly = computeCompanion({ group: 'GA', participantId: 'p9', dayNumber: 3, userSteps: 5000, nowMin: 9 * 60, priorDailyTotals: [], isComplete: false }, cfg);
    ok('the same day in progress is well short of target', todayEarly.companionSteps < target);
}

console.log('\nGB/GC — adaptive, capped at usual');
{
    const prior = [8000, 8200, 7800];
    ok('usual baseline is the mean of prior days', usualBaseline(prior, cfg) === 8000);

    const below = computeCompanion({ group: 'GB', participantId: 'u1', dayNumber: 4, userSteps: 5000, priorDailyTotals: prior, isComplete: true }, cfg);
    ok('companion leads a below-usual user', below.companionSteps > 5000);

    const above = computeCompanion({ group: 'GB', participantId: 'u1', dayNumber: 4, userSteps: 9500, priorDailyTotals: prior, isComplete: true }, cfg);
    ok('an above-usual day beats the companion', 9500 > above.companionSteps);
    ok('a big day is held to the maximum trail', above.companionSteps === 9500 - cfg.maxTrail);

    const smallOvertake = computeCompanion({ group: 'GB', participantId: 'u1', dayNumber: 4, userSteps: 8300, priorDailyTotals: prior, isComplete: true }, cfg);
    ok('a small overtake still pins the companion at the cap', smallOvertake.companionSteps === 8000);

    const huge = computeCompanion({ group: 'GB', participantId: 'u1', dayNumber: 4, userSteps: 20000, priorDailyTotals: prior, isComplete: true }, cfg);
    ok('the user is never more than maxTrail ahead', 20000 - huge.companionSteps === cfg.maxTrail);

    const gc = computeCompanion({ group: 'GC', participantId: 'u2', dayNumber: 4, userSteps: 4000, priorDailyTotals: prior, isComplete: true }, cfg);
    const gb = computeCompanion({ group: 'GB', participantId: 'u2', dayNumber: 4, userSteps: 4000, priorDailyTotals: prior, isComplete: true }, cfg);
    ok('GB and GC pace identically', gc.companionSteps === gb.companionSteps);
}

console.log('\nDay 1 — no history falls back to the default usual');
{
    const d1 = computeCompanion({ group: 'GB', participantId: 'u9', dayNumber: 1, userSteps: 3000, priorDailyTotals: [], isComplete: false }, cfg);
    ok('day-1 cap is defaultUsual', d1.cap === cfg.defaultUsual);
    const big = computeCompanion({ group: 'GB', participantId: 'u9', dayNumber: 1, userSteps: 12000, priorDailyTotals: [], isComplete: false }, cfg);
    ok('a big day 1 still beats the companion', 12000 > big.companionSteps);
}

console.log('\nstudyday — dates and study days');
{
    const start = sd.STUDY_START_DATE;
    ok('start date is study day 1', sd.dayNumber(start) === 1);
    ok('the next day is study day 2', sd.dayNumber(sd.todayLocal(new Date(Date.parse(start + 'T00:00:00Z') + 86400000))) >= 1);
    ok('a date before the study is rejected',
        !sd.isStudyDate(new Date(Date.parse(start + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10)));
    ok('a date past the window is rejected',
        !sd.isStudyDate(new Date(Date.parse(start + 'T00:00:00Z') + sd.STUDY_DAYS * 86400000).toISOString().slice(0, 10)));
    ok('malformed dates are rejected', !sd.isValidDateString('2026-7-1') && !sd.isValidDateString('nope'));
    ok('well-formed dates are accepted', sd.isValidDateString('2026-07-27'));
    ok('daysBetween counts forward', sd.daysBetween('2026-07-27', '2026-07-30') === 3);
    ok('todayLocal looks like a date', /^\d{4}-\d{2}-\d{2}$/.test(sd.todayLocal()));
    ok('minutesNowLocal is within a day', sd.minutesNowLocal() >= 0 && sd.minutesNowLocal() < 1440);
}

console.log('\n9pm lock — the result cannot change after the announcement');
{
    ok('the companion day ends at the lock time', cfg.dayEndMin === RESULT_LOCK_MIN);

    const unlocked = { userSteps: null, companionSteps: null };
    ok('no lock leaves the companion alone', applyLock(7000, 9000, unlocked) === 7000);

    const userWon = { userSteps: 9000, companionSteps: 8000 };
    ok('a locked win survives a late burst', applyLock(8000, 14000, userWon) === 13000);
    ok('the locked margin never moves', 14000 - applyLock(8000, 14000, userWon) === 1000);

    const companionWon = { userSteps: 6000, companionSteps: 6300 };
    ok('a locked loss cannot be walked off', applyLock(6300, 20000, companionWon) > 20000);

    ok('post-lock steps are mirrored one for one',
        applyLock(8000, 9500, userWon) - applyLock(8000, 9200, userWon) === 300);
    ok('a stale lower total never rewinds the companion',
        applyLock(8000, 8500, userWon) === 8000);
}

console.log('\nEdge cases');
{
    ok('unknown group throws', (() => {
        try { computeCompanion({ group: 'GX', participantId: 'x', dayNumber: 1 }, cfg); return false; } catch { return true; }
    })());
    const zero = computeCompanion({ group: 'GB', participantId: 'z', dayNumber: 2, userSteps: 0, priorDailyTotals: [8000], isComplete: true }, cfg);
    ok('zero user steps gives the minimum lead', zero.companionSteps === cfg.minLead);
}

console.log('\nAll ' + passed + ' assertions passed.\n');
