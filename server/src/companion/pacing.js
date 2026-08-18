'use strict';

const RESULT_LOCK_MIN = 21 * 60;
const PACING_VERSION = 2;
const DAY_MIN = 24 * 60;

const GA_HOUR_WEIGHTS = [
    [6, 2], [7, 5], [8, 9], [9, 6], [10, 5], [11, 6], [12, 10], [13, 8],
    [14, 5], [15, 6], [16, 8], [17, 9], [18, 7], [19, 8], [20, 6],
];

const DEFAULT_CONFIG = {
    gaTarget: 5000,
    gaNoise: 500,
    dayStartMin: 6 * 60,
    dayEndMin: RESULT_LOCK_MIN,
    shapeJitter: 0.35,
    plateauFrom: 10,
    plateauTo: 15,
    maxPlateaus: 2,
    maxLead: 200,
    maxTrail: 850,
    tickMin: 15,
    lambda: 0.3,
    rateAlpha: 0.25,
    maxPacePerTick: 400,
    maxCatchUpPerTick: 70,
    catchUpTaperMin: 17 * 60,
    idleChunkChance: 0.55,
    restGap: 120,
    idleStepsPerTick: 40,
    restFloor: 0,
    idleGraceMin: 45,
    idleDriftPerHour: 60,
    idleTargetCap: 70,
    wanderAmpSlow: 90,
    wanderPeriodSlow: 150,
    wanderAmpFast: 45,
    wanderPeriodFast: 50,
    burstMinSteps: 900,
    burstMaxSteps: 1300,
    burstMultiple: 2,
    burstBias: -750,
    burstHoldMin: 360,
    burstFullHoldMin: 150,
    endgameStartMin: 17 * 60 + 30,
    endgameWinGap: 200,
    endgameWinStretch: 1200,
    endgameLossGap: 60,
    endgameLossStretch: 400,
    projectionCap: 1.15,
    creditStepWeight: 0.95,
    creditBurstWeight: 0.25,
    burstNorm: 2000,
    winCredit: 1.05,
    lossCredit: 1.0,
    baselineAlpha: 0.4,
    defaultUsual: 5000,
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

function sum(list) {
    return list.reduce((a, b) => a + b, 0);
}

function emptyDay() {
    return new Array(24).fill(0);
}

function cumulativeAt(hourly, nowMin) {
    const limit = clamp(nowMin, 0, DAY_MIN);
    let total = 0;
    for (let h = 0; h < 24; h++) {
        const start = h * 60;
        if (limit <= start) break;
        total += (hourly[h] ?? 0) * Math.min(1, (limit - start) / 60);
    }
    return Math.round(total);
}

function spread(total, weights) {
    const out = emptyDay();
    const weightSum = sum(weights);
    if (total <= 0 || weightSum <= 0) return out;
    let assigned = 0;
    let last = 0;
    for (let h = 0; h < 24; h++) {
        if (weights[h] <= 0) continue;
        out[h] = Math.round((total * weights[h]) / weightSum);
        assigned += out[h];
        last = h;
    }
    out[last] = Math.max(0, out[last] + (total - assigned));
    return out;
}

function reconcileTotal(hourly, total) {
    const out = emptyDay();
    for (let h = 0; h < 24; h++) out[h] = Math.max(0, Math.round(hourly[h] ?? 0));
    let delta = total - sum(out);
    for (let h = 23; h >= 0 && delta < 0; h--) {
        const take = Math.min(out[h], -delta);
        out[h] -= take;
        delta += take;
    }
    if (delta > 0) out[23] += delta;
    return out;
}

function normaliseHourly(hourly) {
    if (!Array.isArray(hourly)) return null;
    const out = emptyDay();
    for (let h = 0; h < 24 && h < hourly.length; h++) {
        const v = Number(hourly[h]);
        out[h] = Number.isFinite(v) && v > 0 ? Math.round(v) : 0;
    }
    return out;
}

function syntheticHourly(total, nowMin) {
    const limit = clamp(nowMin, 0, DAY_MIN);
    const weights = emptyDay();
    for (const [hour, base] of GA_HOUR_WEIGHTS) {
        const start = hour * 60;
        if (limit <= start) continue;
        weights[hour] = base * Math.min(1, (limit - start) / 60);
    }
    if (sum(weights) <= 0) {
        const out = emptyDay();
        out[clamp(Math.floor(limit / 60), 0, 23)] = Math.max(0, Math.round(total));
        return out;
    }
    return spread(Math.max(0, Math.round(total)), weights);
}

function userHourlyFor(userSteps, hourly, nowMin) {
    const total = Math.max(0, Math.round(userSteps || 0));
    const given = normaliseHourly(hourly);
    const givenSum = given ? sum(given) : 0;
    if (!given || givenSum <= 0) return syntheticHourly(total, nowMin);
    if (givenSum === total) return given;
    return spread(total, given);
}

function gaDailyTarget(dayNumber, participantId, cfg = DEFAULT_CONFIG) {
    const d = Math.max(1, Math.round(dayNumber));
    const noise = (seededUnit(hashStr(`${participantId}:${d}`)) * 2 - 1) * cfg.gaNoise;
    return Math.max(0, Math.round(cfg.gaTarget + noise));
}

function gaHourlyPlan(dayNumber, participantId, cfg = DEFAULT_CONFIG) {
    const d = Math.max(1, Math.round(dayNumber));
    const seed = `${participantId}:${d}`;
    const weights = emptyDay();
    for (const [hour, base] of GA_HOUR_WEIGHTS) {
        if (hour * 60 < cfg.dayStartMin || hour * 60 >= cfg.dayEndMin) continue;
        const u = seededUnit(hashStr(`${seed}:hour${hour}`));
        weights[hour] = Math.max(0.2, base * (1 + cfg.shapeJitter * (u * 2 - 1)));
    }
    const candidates = [];
    for (let h = cfg.plateauFrom; h <= cfg.plateauTo; h++) {
        if (weights[h] > 0) candidates.push(h);
    }
    const count = 1 + Math.floor(seededUnit(hashStr(`${seed}:plateaus`)) * cfg.maxPlateaus);
    for (let i = 0; i < count && candidates.length > 0; i++) {
        const at = Math.floor(seededUnit(hashStr(`${seed}:plateau${i}`)) * candidates.length);
        weights[candidates.splice(at, 1)[0]] = 0;
    }
    return spread(gaDailyTarget(d, participantId, cfg), weights);
}

function gaCompanionSteps(dayNumber, participantId, nowMin, isComplete, cfg = DEFAULT_CONFIG) {
    const plan = gaHourlyPlan(dayNumber, participantId, cfg);
    if (isComplete) return sum(plan);
    return cumulativeAt(plan, Math.min(nowMin, cfg.dayEndMin));
}

function baselineSteps(priorDailyTotals, cfg = DEFAULT_CONFIG) {
    if (!priorDailyTotals || priorDailyTotals.length === 0) return cfg.defaultUsual;
    let acc = null;
    for (const total of priorDailyTotals) {
        acc = acc === null ? total : acc + cfg.baselineAlpha * (total - acc);
    }
    return acc;
}

function profileFraction(minute) {
    let done = 0;
    let all = 0;
    for (const [hour, weight] of GA_HOUR_WEIGHTS) {
        all += weight;
        const start = hour * 60;
        if (minute > start) done += weight * Math.min(1, (minute - start) / 60);
    }
    return all > 0 ? done / all : 1;
}

function endgameGap(credit, cfg) {
    if (credit >= cfg.winCredit) {
        return -clamp(
            cfg.endgameWinGap + (credit - cfg.winCredit) * cfg.endgameWinStretch,
            cfg.endgameWinGap,
            cfg.maxTrail
        );
    }
    if (credit < cfg.lossCredit) {
        return clamp(
            cfg.endgameLossGap + (cfg.lossCredit - credit) * cfg.endgameLossStretch,
            cfg.endgameLossGap,
            cfg.maxLead
        );
    }
    return 0;
}

function adaptivePlan({ participantId, dateLocal, userHourly, baseline }, cfg = DEFAULT_CONFIG) {
    const seed = `${participantId}:${dateLocal}`;
    const phaseSlow = seededUnit(hashStr(`${seed}:wander-slow`)) * Math.PI * 2;
    const phaseFast = seededUnit(hashStr(`${seed}:wander-fast`)) * Math.PI * 2;
    const usual = baseline > 0 ? baseline : cfg.defaultUsual;
    const burstThreshold = clamp(
        (cfg.burstMultiple * usual) / GA_HOUR_WEIGHTS.length,
        cfg.burstMinSteps,
        cfg.burstMaxSteps
    );
    const step = cfg.tickMin;
    const perHour = 60 / step;
    const plan = emptyDay();
    let user = 0;
    let companion = 0;
    let pace = usual / (GA_HOUR_WEIGHTS.length * perHour);
    let idleFor = 0;
    let burstSteps = 0;
    let burstAt = null;
    let earnedWin = false;

    for (let m = 0; m < cfg.dayEndMin; m += step) {
        const h = Math.floor(m / 60);
        const hourSteps = userHourly[h] ?? 0;
        if (m % 60 === 0 && hourSteps >= burstThreshold) {
            burstSteps += hourSteps;
            burstAt = m;
        }
        const increment = hourSteps / perHour;
        const nextUser = user + increment;
        const gap = companion - user;

        const awake = m + step > cfg.dayStartMin;
        idleFor = awake && increment < cfg.idleStepsPerTick ? idleFor + step : 0;

        let target =
            cfg.restGap +
            cfg.wanderAmpSlow * Math.sin((2 * Math.PI * m) / cfg.wanderPeriodSlow + phaseSlow) +
            cfg.wanderAmpFast * Math.sin((2 * Math.PI * m) / cfg.wanderPeriodFast + phaseFast);

        const holding = burstAt !== null && m - burstAt < cfg.burstHoldMin;
        if (holding) {
            const held = m - burstAt;
            const fade = Math.max(1, cfg.burstHoldMin - cfg.burstFullHoldMin);
            target += cfg.burstBias * clamp(1 - (held - cfg.burstFullHoldMin) / fade, 0, 1);
        } else if (idleFor > 0) {
            const drift =
                idleFor > cfg.idleGraceMin
                    ? (cfg.idleDriftPerHour * (idleFor - cfg.idleGraceMin)) / 60
                    : 0;
            target = Math.max(target + Math.min(drift, cfg.idleTargetCap), cfg.restFloor);
        }

        let resolve = 0;
        if (m >= cfg.catchUpTaperMin) {
            const projected = Math.min(
                nextUser / Math.max(0.5, profileFraction(m)),
                nextUser * cfg.projectionCap
            );
            const credit =
                cfg.creditStepWeight * (projected / usual) +
                cfg.creditBurstWeight * Math.min(1, burstSteps / cfg.burstNorm);
            resolve = endgameGap(credit, cfg);
            if (resolve < 0) earnedWin = true;
            if (earnedWin) resolve = Math.min(resolve, -cfg.endgameWinGap);
        }

        if (m >= cfg.endgameStartMin && resolve !== 0) {
            const blend = clamp(
                (m - cfg.endgameStartMin) / Math.max(1, cfg.dayEndMin - cfg.endgameStartMin),
                0,
                1
            );
            target = target * (1 - blend) + resolve * blend;
            if (resolve < 0) target = Math.min(target, gap);
        }

        target = clamp(target, -cfg.maxTrail, cfg.maxLead);

        let catchUp = cfg.maxCatchUpPerTick;
        if (m >= cfg.catchUpTaperMin && resolve <= 0) {
            const done = clamp(
                (m - cfg.catchUpTaperMin) / Math.max(1, cfg.dayEndMin - cfg.catchUpTaperMin),
                0,
                1
            );
            catchUp *= 1 - done;
        }

        const open =
            m >= cfg.endgameStartMin ||
            seededUnit(hashStr(`${seed}:tick${m}`)) < cfg.idleChunkChance;
        const pull = awake && open ? (cfg.lambda / cfg.idleChunkChance) * (target - gap) : 0;
        const cruise = Math.min(pace, cfg.maxPacePerTick);
        const moved = awake ? Math.max(0, cruise + clamp(pull, -cruise, catchUp)) : 0;
        pace += cfg.rateAlpha * (increment - pace);

        const roundedUser = Math.round(nextUser);
        const desired = nextUser + target;
        let advanced = companion + moved;
        const protectLead = gap < 0 || (m >= cfg.catchUpTaperMin && resolve <= 0);
        if (gap <= target) advanced = Math.min(advanced, desired);
        else if (protectLead) advanced = Math.min(advanced, companion + increment);

        let next = clamp(
            Math.round(advanced),
            roundedUser - cfg.maxTrail,
            roundedUser + cfg.maxLead
        );
        if (next < companion) next = companion;

        plan[h] += next - companion;
        companion = next;
        user = nextUser;
    }

    return plan;
}

function mirrorAfterLock(plan, userHourly) {
    const out = plan.slice();
    for (let h = Math.floor(RESULT_LOCK_MIN / 60); h < 24; h++) {
        out[h] = (out[h] ?? 0) + (userHourly[h] ?? 0);
    }
    return out;
}

function computeCompanion(p, cfg = DEFAULT_CONFIG) {
    const {
        group, participantId, dayNumber, dateLocal, userSteps,
        nowMin, priorDailyTotals, isComplete, userHourly,
    } = p;
    const clock = isComplete ? DAY_MIN : (Number.isFinite(nowMin) ? nowMin : cfg.dayEndMin);
    const hours = userHourlyFor(userSteps ?? 0, userHourly, clock);
    const baseline = baselineSteps(priorDailyTotals, cfg);

    let plan;
    if (group === 'GA') {
        plan = gaHourlyPlan(dayNumber, participantId, cfg);
    } else if (group === 'GB' || group === 'GC') {
        plan = adaptivePlan(
            {
                participantId,
                dateLocal: dateLocal ?? `day${dayNumber}`,
                userHourly: hours,
                baseline,
            },
            cfg
        );
    } else {
        throw new Error(`Unknown group: ${group}`);
    }

    const hourly = mirrorAfterLock(plan, hours);
    const walked = Math.max(0, Math.round(userSteps ?? 0));
    const reached = isComplete ? sum(hourly) : cumulativeAt(hourly, clock);
    const companionSteps =
        group === 'GA'
            ? reached
            : Math.max(0, clamp(reached, walked - cfg.maxTrail, walked + cfg.maxLead));
    return { companionSteps, hourly, baseline: Math.round(baseline), userHourly: hours };
}

function applyLock(companionSteps, userSteps, lock) {
    if (!lock || lock.userSteps == null) return companionSteps;
    return lock.companionSteps + Math.max(0, userSteps - lock.userSteps);
}

module.exports = {
    DEFAULT_CONFIG,
    RESULT_LOCK_MIN,
    PACING_VERSION,
    adaptivePlan,
    applyLock,
    baselineSteps,
    computeCompanion,
    cumulativeAt,
    gaCompanionSteps,
    gaDailyTarget,
    gaHourlyPlan,
    reconcileTotal,
    userHourlyFor,
};
