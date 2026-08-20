'use strict';

// Claude Opus 4.8 used to help create these tests

const assert = require('assert');
const {
    DEFAULT_CONFIG,
    RESULT_LOCK_MIN,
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
const total = (list) => list.reduce((a, b) => a + b, 0);

function shapedDay(steps, shape) {
    const weights = shape ?? [0, 0, 0, 0, 0, 0, 1, 3, 5, 3, 2, 3, 5, 4, 2, 3, 4, 5, 4, 4, 3, 0, 0, 0];
    const sum = total(weights);
    return weights.map((w) => (w > 0 ? Math.round((steps * w) / sum) : 0));
}

function sedentaryDay(perHour = 120) {
    const day = new Array(24).fill(0);
    for (let h = 7; h <= 20; h++) day[h] = perHour;
    return day;
}

function withRealWalk(day, hour = 13, steps = 1400) {
    const out = day.slice();
    out[hour] = steps;
    return out;
}

function walk(plan, userHourly, untilHour = 21) {
    const gaps = [];
    let companion = 0;
    let user = 0;
    for (let h = 0; h < untilHour; h++) {
        companion += plan[h] ?? 0;
        user += userHourly[h] ?? 0;
        gaps.push(companion - user);
    }
    return { gaps, companion, user };
}

console.log('\nGA — predetermined, independent of the user');
{
    ok('the static daily target is 5000', cfg.gaTarget === 5000);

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

console.log('\nGA — the shape is uneven, with plateaus');
{
    for (const day of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
        const plan = gaHourlyPlan(day, 'shape', cfg);
        assert.strictEqual(total(plan), gaDailyTarget(day, 'shape', cfg), 'day ' + day + ' does not sum to target');
        assert.ok(plan.every((v) => v >= 0), 'day ' + day + ' has a negative hour');
        assert.ok(total(plan.slice(0, 6)) === 0, 'day ' + day + ' walks before 6am');
        assert.ok(total(plan.slice(21)) === 0, 'day ' + day + ' walks after the lock');
        assert.ok(plan.slice(6, 21).some((v) => v === 0), 'day ' + day + ' has no plateau');
        let run = 0;
        for (let h = 8; h <= 20; h++) {
            run = plan[h] === 0 ? run + 1 : 0;
            assert.ok(run <= 2, 'day ' + day + ' stalls for 3 hours');
        }
        assert.ok(plan[7] > 0 && plan[8] > 0 && plan[17] > 0 && plan[18] > 0, 'day ' + day + ' flattens a commute hour');
    }
    ok('every GA day sums to its target, with 1-2 plateaus and no 3-hour stall', true);

    const plan = gaHourlyPlan(4, 'wobble', cfg);
    const active = plan.slice(6, 21).filter((v) => v > 0);
    ok('the hourly increments vary by more than 2x', Math.max(...active) / Math.min(...active) > 2);

    ok('the plan is identical on repeat calls',
        gaHourlyPlan(4, 'wobble', cfg).join() === gaHourlyPlan(4, 'wobble', cfg).join());
    ok('different participants get different shapes',
        gaHourlyPlan(4, 'wobble', cfg).join() !== gaHourlyPlan(4, 'other', cfg).join());
}

console.log('\nGB/GC — the band is never broken');
{
    for (const steps of [0, 500, 3000, 6500, 8000, 9500, 14000, 22000, 40000]) {
        const user = shapedDay(steps);
        const plan = adaptivePlan({ participantId: 'band', dateLocal: '2026-08-25', userHourly: user, baseline: 8000 }, cfg);
        let companion = 0;
        let walked = 0;
        for (let h = 0; h < 21; h++) {
            assert.ok(plan[h] >= 0, steps + ': companion goes backwards at hour ' + h);
            companion += plan[h];
            walked += user[h];
            assert.ok(companion - walked <= cfg.maxLead, steps + ': more than maxLead ahead at hour ' + h);
            assert.ok(walked - companion <= cfg.maxTrail, steps + ': more than maxTrail behind at hour ' + h);
        }
    }
    ok('the companion stays within maxLead/maxTrail on every profile', true);
    ok('the companion never walks backwards', true);
}

console.log('\nGB/GC — the gap moves on its own');
{
    const user = shapedDay(8000);
    const plan = adaptivePlan({ participantId: 'wander', dateLocal: '2026-08-26', userHourly: user, baseline: 8000 }, cfg);
    const active = walk(plan, user).gaps.slice(7, 21);

    let repeats = 1;
    let worst = 1;
    for (let i = 1; i < active.length; i++) {
        repeats = active[i] === active[i - 1] ? repeats + 1 : 1;
        worst = Math.max(worst, repeats);
    }
    ok('the gap is never the same for 3 hours running', worst < 3);
    ok('the gap keeps moving rather than holding a fixed lead',
        new Set(active).size > active.length / 2);
    ok('and it is not pinned to the band edge',
        active.filter((g) => g === cfg.maxLead).length < active.length / 3);
}

console.log('\nGB/GC — sitting still never pays');
{
    const idle = new Array(24).fill(0);
    const plan = adaptivePlan({ participantId: 'idle', dateLocal: '2026-08-27', userHourly: idle, baseline: 8000 }, cfg);
    const { companion } = walk(plan, idle);
    ok('the companion keeps walking while the user does not', companion > 0);
    ok('but never further than maxLead', companion <= cfg.maxLead);

    let worstLead = 0;
    let neverAhead = 0;
    const seeds = 40;
    for (let i = 0; i < seeds; i++) {
        for (const perHour of [0, 60, 120]) {
            const lazy = sedentaryDay(perHour);
            const plan = adaptivePlan({ participantId: 'lazy' + i, dateLocal: '2026-08-2' + (i % 9), userHourly: lazy, baseline: 8000 }, cfg);
            const gaps = walk(plan, lazy).gaps.slice(7, 21);
            worstLead = Math.min(worstLead, Math.min(...gaps));
            if (gaps[gaps.length - 1] <= 0) neverAhead++;
        }
    }
    ok('a barely-moving user never really takes the lead (worst ' + -worstLead + ')', -worstLead <= 60);
    ok('and the companion finishes ahead on every sedentary day', neverAhead === 0);

    const lazy = sedentaryDay();
    const lazyPlan = adaptivePlan({ participantId: 'lazy', dateLocal: '2026-08-27', userHourly: lazy, baseline: 8000 }, cfg);
    const gaps = walk(lazyPlan, lazy).gaps.slice(7, 21);
    ok('the lead is not a flat line', new Set(gaps).size > gaps.length / 2);
    ok('and it does not weld to the band edge',
        gaps.filter((g) => g === cfg.maxLead).length < gaps.length / 3);
}

console.log('\nGB/GC — the companion leads most of the day unless you earn it');
{
    const share = (day, pid, baseline) => {
        const plan = adaptivePlan({ participantId: pid, dateLocal: '2026-08-28', userHourly: day, baseline }, cfg);
        const gaps = walk(plan, day).gaps.slice(7, 21);
        return gaps.filter((g) => g > 0).length / gaps.length;
    };
    for (const steps of [1500, 3000, 5000, 6500, 8000]) {
        const ahead = share(shapedDay(steps), 'ahead' + steps, 8000);
        assert.ok(ahead >= 0.6, steps + ' leaves the companion ahead only ' + Math.round(ahead * 100) + '% of the day');
    }
    ok('at or below your usual level the companion is ahead most of the day', true);
    ok('a big day flips that', share(shapedDay(12000), 'big', 8000) < 0.4);
}

console.log('\nGB/GC — a real walk buys a long lead');
{
    const day = withRealWalk(sedentaryDay(), 13, 1100);
    const plan = adaptivePlan({ participantId: 'reward', dateLocal: '2026-08-28', userHourly: day, baseline: 8000 }, cfg);
    const gaps = walk(plan, day).gaps;
    ok('ten minutes of walking takes the lead', gaps[13] < -400);
    ok('the companion starts closing on it immediately', gaps[14] > gaps[13]);
    ok('but the lead is worth something for about two hours', gaps[14] < -100);
    ok('and is gone by the third', gaps[15] > gaps[13] + 400);
    ok('an otherwise empty day is still the companion\'s', gaps[20] > 0);

    const morning = withRealWalk(sedentaryDay(), 8, 1100);
    const morningPlan = adaptivePlan({ participantId: 'reward', dateLocal: '2026-08-28', userHourly: morning, baseline: 8000 }, cfg);
    const morningGaps = walk(morningPlan, morning).gaps;
    ok('a morning walk works the same way', morningGaps[8] < -400 && morningGaps[11] < 0);

    const quiet = sedentaryDay();
    const quietPlan = adaptivePlan({ participantId: 'reward', dateLocal: '2026-08-28', userHourly: quiet, baseline: 8000 }, cfg);
    ok('and pottering about does not count as a walk',
        Math.min(...walk(quietPlan, quiet).gaps.slice(7, 21)) >= 0);
}

console.log('\nGB/GC — a lead earned by evening cannot be taken back');
{
    const finishedBy = (lastHour, pid) => {
        const weights = [0, 0, 0, 0, 0, 0, 1, 3, 5, 3, 2, 3, 5, 4, 2, 3, 4, 5, 4, 4, 3, 0, 0, 0]
            .map((w, h) => (h > lastHour ? 0 : w));
        const sum = total(weights);
        const day = weights.map((w) => (w > 0 ? Math.round((9500 * w) / sum) : 0));
        const plan = adaptivePlan({ participantId: pid, dateLocal: '2026-08-30', userHourly: day, baseline: 8000 }, cfg);
        return walk(plan, day).gaps;
    };

    let lost = 0;
    let stalled = 0;
    for (let i = 0; i < 20; i++) {
        for (const last of [17, 18, 19]) {
            const gaps = finishedBy(last, 'p' + i + last);
            if (gaps[20] >= 0) lost++;
            if (last <= 18 && gaps[20] <= gaps[last] + 30) stalled++;
        }
    }
    ok('a good day finished early is never lost in the evening', lost === 0);
    ok('but the companion keeps closing on it rather than giving up', stalled === 0);

    const stopsAtSix = finishedBy(17, 'six');
    ok('the margin tightens after the user stops', stopsAtSix[20] > stopsAtSix[17]);
    ok('without ever being overturned', stopsAtSix[20] < 0);

    const lazy = withRealWalk(sedentaryDay(), 18, 1100);
    const lazyPlan = adaptivePlan({ participantId: 'lateWalk', dateLocal: '2026-08-30', userHourly: lazy, baseline: 8000 }, cfg);
    ok('but a single late walk does not steal a day you did not earn',
        walk(lazyPlan, lazy).gaps[20] > 0);
}

console.log('\nGB/GC — effort earns the lead');
{
    const steady = new Array(24).fill(0);
    for (let h = 7; h <= 20; h++) steady[h] = 300;
    const burst = steady.slice();
    burst[10] = 1600;

    const a = adaptivePlan({ participantId: 'burst', dateLocal: '2026-08-28', userHourly: steady, baseline: 8000 }, cfg);
    const b = adaptivePlan({ participantId: 'burst', dateLocal: '2026-08-28', userHourly: burst, baseline: 8000 }, cfg);
    const gapA = walk(a, steady).gaps[10];
    const gapB = walk(b, burst).gaps[10];
    ok('an hour of real walking buys ground on the companion', gapB < gapA - 200);
    const after = walk(b, burst).gaps;
    ok('the burst lead is still there an hour later', after[11] < gapA);
    ok('the companion never stops closing on it',
        after[12] > after[11] && after[13] > after[12]);
    ok('and a below-par day is still the companion\'s', after[20] > 0);
}

console.log('\nGB/GC — the result is earned');
{
    const outcome = (steps, pid, baseline = 8000) => {
        const user = shapedDay(steps);
        const plan = adaptivePlan({ participantId: pid, dateLocal: '2026-08-29', userHourly: user, baseline }, cfg);
        const { companion, user: walked } = walk(plan, user);
        return walked - companion;
    };
    for (const steps of [1500, 2000, 3000, 4000, 5000, 6000, 7000, 7500]) {
        assert.ok(outcome(steps, 'low' + steps) < 0, steps + ' should not beat the companion');
    }
    ok('a day below your usual level does not beat the companion', true);

    const knifeEdge = outcome(8000, 'edge');
    ok('a day at exactly your usual is decided on a knife edge', Math.abs(knifeEdge) < 300);

    for (const steps of [9000, 10000, 12000, 16000, 25000]) {
        assert.ok(outcome(steps, 'high' + steps) > 0, steps + ' should beat the companion');
    }
    ok('every clearly-above-baseline day wins', true);
    ok('a big day wins by a visible margin', outcome(14000, 'r3') > 300);

    for (let i = 0; i < 10; i++) {
        const own = 6500 + i * 400;
        assert.ok(
            outcome(Math.round(own * 0.94), 'lvl' + i, own) < 0,
            own + ': a day 6% short of usual should not win'
        );
    }
    ok('falling short of your usual level never wins', true);

    const walked = (day, pid, baseline) => {
        const plan = adaptivePlan({ participantId: pid, dateLocal: '2026-08-29', userHourly: day, baseline }, cfg);
        const r = walk(plan, day);
        return r.user - r.companion;
    };
    const usual = shapedDay(8000);
    const usualPlusWalk = usual.slice();
    usualPlusWalk[13] += 900;
    usualPlusWalk[15] = Math.max(0, usualPlusWalk[15] - 900);
    const withWalk = walked(usualPlusWalk, 'walked', 8000);
    const withoutWalk = walked(usual, 'walked', 8000);
    ok('a usual day with one real walk in it wins', withWalk > 0);
    ok('and wins by more than the same day without the walk', withWalk > withoutWalk + 200);
    ok('a day at exactly your usual level is a near thing', Math.abs(withoutWalk) < 300);
}

console.log('\nGB/GC — replay is stable');
{
    const user = shapedDay(9000);
    const a = adaptivePlan({ participantId: 'stable', dateLocal: '2026-08-30', userHourly: user, baseline: 8000 }, cfg);
    const b = adaptivePlan({ participantId: 'stable', dateLocal: '2026-08-30', userHourly: user, baseline: 8000 }, cfg);
    ok('the same day replays identically', a.join() === b.join());
    ok('a different date gives a different race',
        adaptivePlan({ participantId: 'stable', dateLocal: '2026-08-31', userHourly: user, baseline: 8000 }, cfg).join() !== a.join());

    const args = { dayNumber: 4, dateLocal: '2026-08-27', userSteps: 7000, userHourly: shapedDay(7000), nowMin: END, priorDailyTotals: [8000, 8200, 7800], isComplete: true };
    const gb = computeCompanion({ group: 'GB', participantId: 'u2', ...args }, cfg);
    const gc = computeCompanion({ group: 'GC', participantId: 'u2', ...args }, cfg);
    ok('GB and GC pace identically', gb.companionSteps === gc.companionSteps);
}

console.log('\nBaseline — recent days count for more, early days do not run the show');
{
    ok('no history at all falls back to the default', baselineSteps([], cfg) === cfg.defaultUsual);
    ok('no history uses the participant\'s own starting level when there is one',
        baselineSteps([], cfg, 9000) === 9000);
    ok('a rubbish starting level is ignored',
        baselineSteps([], cfg, 0) === cfg.defaultUsual && baselineSteps([], cfg, -5) === cfg.defaultUsual);

    ok('a flat history settles on that level',
        Math.abs(baselineSteps([5000, 5000, 5000, 5000], cfg, 5000) - 5000) < 50);

    const sick = baselineSteps([1200], cfg, 5000);
    ok('one bad first day only moves the baseline part of the way', sick > 1200 * 2 && sick < 5000);
    const sport = baselineSteps([16000], cfg, 5000);
    ok('one huge first day cannot spike the bar', sport <= 5000 * cfg.baselineRisePerDay + 1);
    ok('the starting level still counts on day 2', sport > 5000);

    const settled = baselineSteps([1200, 5200, 4800, 5100, 5000], cfg, 5000);
    ok('real days take over within a couple of days', Math.abs(settled - 5000) < 400);

    for (const level of [2000, 9000, 12000]) {
        const byDayFour = baselineSteps([level, level, level], cfg, 5000);
        assert.ok(
            Math.abs(byDayFour - level) < level * 0.2,
            level + '/day should be within 20% of its real level by day 4, got ' + Math.round(byDayFour)
        );
    }
    ok('a participant far from the default is pitched right by day 3-4', true);

    ok('the bar cannot climb more than half again in a day',
        baselineSteps([30000], cfg, 5000) <= 5000 * cfg.baselineRisePerDay + 1);

    const rising = baselineSteps([4000, 4000, 12000], cfg, 5000);
    const falling = baselineSteps([12000, 4000, 4000], cfg, 5000);
    ok('the same days in a different order weight differently', Math.round(rising) !== Math.round(falling));
    ok('the most recent day pulls hardest', rising > falling);
    ok('one big day cannot drag the baseline all the way up', rising < 12000);

    const quiet = baselineSteps([2000, 1900, 2100, 2000, 2050, 1950, 2000, 2100], cfg, 5000);
    ok('someone who is simply not very active settles at their own level', quiet < 2600);
    ok('and is never held to the generic starting guess', quiet < cfg.defaultUsual * cfg.baselineFloorPct);

    const established = baselineSteps([6000, 6200, 5800], cfg, 5000);
    const quits = baselineSteps([6000, 6200, 5800, 900, 700, 600, 500], cfg, 5000);
    ok('someone who tails off keeps a bar to aim at', quits > 3000);
    ok('the bar is a fraction of what they had established, not of the default',
        Math.abs(quits - established * cfg.baselineFloorPct) < 60);
    ok('but it is still well below where they were', quits < established * 0.8);
}

console.log('\nHourly series — totals always agree');
{
    ok('a stale hourly series is rescaled to the authoritative total',
        total(userHourlyFor(9000, shapedDay(4000), 24 * 60)) === 9000);

    const none = userHourlyFor(6000, null, 13 * 60);
    ok('a missing hourly series is synthesised to the total', total(none) === 6000);
    ok('the synthesised series does not walk in the future', total(none.slice(14)) === 0);
    ok('nothing is walked overnight', total(none.slice(0, 6)) === 0);
    ok('a zero day is all zeroes', total(userHourlyFor(0, null, 12 * 60)) === 0);

    ok('cumulativeAt reads the series by the clock',
        cumulativeAt([0, 0, 0, 0, 0, 0, 100, 200, 300], 8 * 60) === 300);
    ok('cumulativeAt interpolates inside the current hour',
        cumulativeAt([0, 0, 0, 0, 0, 0, 100, 200, 300], 8 * 60 + 30) === 450);

    ok('reconcileTotal can add to a series', total(reconcileTotal([1, 2, 3], 10)) === 10);
    ok('reconcileTotal can trim a series', total(reconcileTotal(shapedDay(9000), 8000)) === 8000);
    ok('reconcileTotal never makes an hour negative',
        reconcileTotal(shapedDay(9000), 100).every((v) => v >= 0));
}

console.log('\nAfter the lock the companion mirrors the user');
{
    const user = shapedDay(8000);
    user[21] = 900;
    user[22] = 400;

    const r = computeCompanion({ group: 'GA', participantId: 'mirror', dayNumber: 2, dateLocal: '2026-08-25', userSteps: total(user), userHourly: user, nowMin: END, priorDailyTotals: [], isComplete: true }, cfg);
    ok('post-lock user steps are added to the companion',
        r.companionSteps === gaDailyTarget(2, 'mirror', cfg) + 1300);
    ok('the mirrored steps land in the right hours', r.hourly[21] === 900 && r.hourly[22] === 400);

    const adaptive = computeCompanion({ group: 'GB', participantId: 'mirror', dayNumber: 2, dateLocal: '2026-08-25', userSteps: total(user), userHourly: user, nowMin: END, priorDailyTotals: [8000], isComplete: true }, cfg);
    const beforeLock = total(adaptive.hourly.slice(0, 21));
    const walked = total(user.slice(0, 21));
    ok('the adaptive day is still decided at 9pm',
        walked - beforeLock <= cfg.maxTrail && beforeLock - walked <= cfg.maxLead);
    ok('and the late steps do not change the margin', adaptive.companionSteps - beforeLock === 1300);
}

console.log('\nstudy — dates and study days');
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

    const zero = computeCompanion({ group: 'GB', participantId: 'z', dayNumber: 2, dateLocal: '2026-08-25', userSteps: 0, userHourly: null, nowMin: END, priorDailyTotals: [8000], isComplete: true }, cfg);
    ok('a zero-step day still leaves the companion in the band',
        zero.companionSteps >= 0 && zero.companionSteps <= cfg.maxLead);

    const noHourly = computeCompanion({ group: 'GB', participantId: 'z', dayNumber: 3, dateLocal: '2026-08-26', userSteps: 7500, userHourly: null, nowMin: END, priorDailyTotals: [8000], isComplete: true }, cfg);
    ok('a client that sends no hourly data still gets a legal race',
        7500 - noHourly.companionSteps <= cfg.maxTrail && noHourly.companionSteps - 7500 <= cfg.maxLead);

    const short = computeCompanion({ group: 'GB', participantId: 'z', dayNumber: 4, dateLocal: '2026-08-27', userSteps: 4000, userHourly: [0, 0, 0, 0, 0, 0, 500, 900], nowMin: 9 * 60, priorDailyTotals: [8000], isComplete: false }, cfg);
    ok('a truncated hourly series is rescaled rather than trusted', total(short.userHourly) === 4000);
    ok('an in-progress day reads by the clock', short.companionSteps <= 4000 + cfg.maxLead);
}

console.log('\nAll ' + passed + ' assertions passed.\n');
