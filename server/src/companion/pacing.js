'use strict';

const RESULT_LOCK_MIN = 21 * 60;

const DEFAULT_CONFIG = {
    gaTarget: 8000,
    gaNoise: 500,
    dayStartMin: 7 * 60,    // 07:00
    dayEndMin: RESULT_LOCK_MIN,
    leadPct: 0.05,
    minLead: 200,
    maxTrail: 850,
    defaultUsual: 8000,
};

function seededUnit(seed) {
    let t = (seed + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h | 0;
}

function clamp(x, lo, hi) {
    return Math.max(lo, Math.min(hi, x));
}

/** Fraction (0..1) of the active day elapsed at nowMin minutes past midnight. */
function dayFraction(nowMin, cfg = DEFAULT_CONFIG) {
    const span = cfg.dayEndMin - cfg.dayStartMin;
    if (span <= 0) return 1;
    return clamp((nowMin - cfg.dayStartMin) / span, 0, 1);
}

/** Same participant and day always give the same number, however often we sync. */
function gaDailyTarget(dayNumber, participantId, cfg = DEFAULT_CONFIG) {
    const d = Math.max(1, Math.round(dayNumber));
    const noise = (seededUnit(hashStr(`${participantId}:${d}`)) * 2 - 1) * cfg.gaNoise;
    return Math.max(0, Math.round(cfg.gaTarget + noise));
}

/** A finished day shows the whole target; today accrues by the clock. */
function gaCompanionSteps(dayNumber, participantId, nowMin, isComplete, cfg = DEFAULT_CONFIG) {
    const target = gaDailyTarget(dayNumber, participantId, cfg);
    return isComplete ? target : Math.round(target * dayFraction(nowMin, cfg));
}

/** Mean of prior daily totals, or the default before any history exists. */
function usualBaseline(priorDailyTotals, cfg = DEFAULT_CONFIG) {
    if (!priorDailyTotals || priorDailyTotals.length === 0) return cfg.defaultUsual;
    return priorDailyTotals.reduce((a, b) => a + b, 0) / priorDailyTotals.length;
}

/**
 * Below their usual the companion sits just ahead. Once they pass it the companion
 * is pinned at the cap and the user overtakes, but never by more than maxTrail —
 * beyond that the companion keeps pace so the lead stays within reach.
 */
function adaptiveCompanionSteps(userSteps, priorDailyTotals, cfg = DEFAULT_CONFIG) {
    const cap = usualBaseline(priorDailyTotals, cfg);
    const lead = Math.max(cfg.minLead, Math.round(userSteps * cfg.leadPct));
    const paced = Math.min(userSteps + lead, cap);
    return Math.round(Math.max(userSteps - cfg.maxTrail, paced));
}

function computeCompanion(p, cfg = DEFAULT_CONFIG) {
    const { group, participantId, dayNumber, userSteps, nowMin, priorDailyTotals, isComplete } = p;
    if (group === 'GA') {
        return {
            companionSteps: gaCompanionSteps(dayNumber, participantId, nowMin, !!isComplete, cfg),
            cap: null,
        };
    }
    if (group === 'GB' || group === 'GC') {
        return {
            companionSteps: adaptiveCompanionSteps(userSteps, priorDailyTotals, cfg),
            cap: Math.round(usualBaseline(priorDailyTotals, cfg)),
        };
    }
    throw new Error(`Unknown group: ${group}`);
}

function applyLock(companionSteps, userSteps, lock) {
    if (!lock || lock.userSteps == null) return companionSteps;
    return lock.companionSteps + Math.max(0, userSteps - lock.userSteps);
}

module.exports = {
    DEFAULT_CONFIG,
    RESULT_LOCK_MIN,
    applyLock,
    gaDailyTarget,
    gaCompanionSteps,
    usualBaseline,
    computeCompanion,
};
