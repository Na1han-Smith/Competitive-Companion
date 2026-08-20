'use strict';
// Claude Opus 5 used to help building the pacing algorithm and this sweep-pacing for testing simulations on this pacing algorithm

const {
    adaptivePlan,
    baselineSteps,
    burstThreshold,
    walkHabitFor,
    DEFAULT_CONFIG,
} = require('../src/companion/pacing');

const cfg = { ...DEFAULT_CONFIG, ...(process.env.SWEEP_CFG ? JSON.parse(process.env.SWEEP_CFG) : {}) };
const DAYS = 10;
const SEEDS = 12;

function rng(seed) {
    let s = (seed | 0) || 1;
    return () => {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        return s / 0x7fffffff;
    };
}

const SPREAD = [0, 0, 0, 0, 0, 0, 1, 3, 5, 3, 2, 3, 5, 4, 2, 3, 4, 5, 4, 4, 3, 0, 0, 0];
const COMMUTE = [0, 0, 0, 0, 0, 0, 1, 4, 8, 2, 1, 2, 4, 3, 1, 2, 3, 8, 5, 3, 2, 0, 0, 0];
const EVENING = [0, 0, 0, 0, 0, 0, 1, 2, 2, 2, 2, 2, 3, 2, 2, 2, 3, 5, 7, 7, 5, 0, 0, 0];
const FLAT = [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0];

const sum = (a) => a.reduce((x, y) => x + y, 0);

function shapeDay(total, weights, r, wobble = 0.5) {
    const w = weights.map((v) => (v > 0 ? v * (1 - wobble / 2 + wobble * r()) : 0));
    const s = sum(w);
    const out = w.map((v) => (v > 0 ? Math.round((total * v) / s) : 0));
    const drift = total - sum(out);
    for (let h = 20; h >= 6 && drift !== 0; h--) {
        if (out[h] > 0) {
            out[h] += drift;
            break;
        }
    }
    return out;
}

function addWalk(day, r, steps) {
    const hour = 8 + Math.floor(r() * 11);
    const out = day.slice();
    out[hour] += steps;
    return out;
}

const ARCHETYPES = [
    {
        key: 'sedentary',
        name: 'Sedentary',
        blurb: 'Desk-bound. 1,500-2,500 steps, no deliberate walking.',
        day: (r) => shapeDay(1500 + Math.round(r() * 1000), FLAT, r, 0.9),
    },
    {
        key: 'light',
        name: 'Light',
        blurb: 'Around campus, no exercise. 3,000-4,500 steps.',
        day: (r) => shapeDay(3000 + Math.round(r() * 1500), SPREAD, r),
    },
    {
        key: 'average',
        name: 'Average student',
        blurb: 'Normal day, 5,000-7,000 steps, no single big walk.',
        day: (r) => shapeDay(5000 + Math.round(r() * 2000), SPREAD, r),
    },
    {
        key: 'commuter',
        name: 'Commuter',
        blurb: 'Two big blocks morning and evening, 6,000-8,000.',
        day: (r) => shapeDay(6000 + Math.round(r() * 2000), COMMUTE, r),
    },
    {
        key: 'walker',
        name: 'Deliberate walker',
        blurb: 'Average base plus one real 20-minute walk each day.',
        day: (r) => addWalk(shapeDay(4500 + Math.round(r() * 1500), SPREAD, r), r, 1800),
    },
    {
        key: 'active',
        name: 'Active',
        blurb: 'On their feet all day, 8,500-10,000.',
        day: (r) => shapeDay(8500 + Math.round(r() * 1500), SPREAD, r),
    },
    {
        key: 'athlete',
        name: 'Athlete',
        blurb: 'Training most days, 12,000-18,000.',
        day: (r) => shapeDay(12000 + Math.round(r() * 6000), SPREAD, r),
    },
    {
        key: 'sporadic',
        name: 'Sporadic',
        blurb: 'Big sport days mixed with near-nothing days.',
        day: (r) => (r() < 0.4
            ? shapeDay(11000 + Math.round(r() * 4000), SPREAD, r)
            : shapeDay(1200 + Math.round(r() * 1200), FLAT, r, 0.9)),
    },
    {
        key: 'nightowl',
        name: 'Evening mover',
        blurb: 'Quiet until 5pm, then most of the day\'s steps.',
        day: (r) => shapeDay(5000 + Math.round(r() * 2500), EVENING, r),
    },
    {
        key: 'improver',
        name: 'Improver',
        blurb: 'Starts quiet, ramps up over the study.',
        day: (r, d) => shapeDay(2500 + d * 700 + Math.round(r() * 800), SPREAD, r),
    },
    {
        key: 'decliner',
        name: 'Decliner',
        blurb: 'Starts well, loses interest after day 4.',
        day: (r, d) => shapeDay(Math.max(700, 7000 - Math.max(0, d - 3) * 1400) + Math.round(r() * 600), SPREAD, r),
    },
    {
        key: 'earlyfinish',
        name: 'Finishes early',
        blurb: 'A good day, all of it done before 6pm, then nothing.',
        day: (r) => shapeDay(7000 + Math.round(r() * 2000), SPREAD.map((v, h) => (h > 17 ? 0 : v)), r),
    },
];

function walkDay(userHourly, plan) {
    const gaps = [];
    let user = 0;
    let companion = 0;
    const userCum = [];
    const compCum = [];
    for (let h = 0; h <= 20; h++) {
        user += userHourly[h] || 0;
        companion += plan[h] || 0;
        if (h >= 6) {
            gaps.push(companion - user);
            userCum.push(user);
            compCum.push(companion);
        }
    }
    return { gaps, userCum, compCum, user, companion };
}

const CONDITIONS = [
    { key: 'H1', label: 'Companion never more than 200 ahead', hard: true },
    { key: 'H2', label: 'User never more than 850 ahead', hard: true },
    { key: 'H3', label: 'Companion never walks backwards', hard: true },
    { key: 'H4', label: 'Identical inputs replay identically', hard: true },
    { key: 'B1', label: 'A below-par day is led by the companion most of the day', hard: false },
    { key: 'B2', label: 'A losing day is lost by 200 or less', hard: false },
    { key: 'B3', label: 'A real walk takes the lead inside the hour', hard: false },
    { key: 'B4', label: 'A real walk is still worth a lead an hour later', hard: false },
    { key: 'B5', label: 'A day 20% above usual is won', hard: false },
    { key: 'B6', label: 'A day at or below usual is not won by coasting', hard: false },
    { key: 'B7', label: 'A day at or above usual is still won at 9pm', hard: false },
    { key: 'B9', label: 'While you sit on a lead the companion is always closing', hard: false },
    { key: 'B8', label: 'The companion never tailgates you in lockstep', hard: false },
];

function evaluate() {
    const tally = {};
    for (const c of CONDITIONS) tally[c.key] = { pass: 0, fail: 0, examples: [] };
    const record = (key, ok, detail) => {
        if (!tally[key]) return;
        if (ok) tally[key].pass += 1;
        else {
            tally[key].fail += 1;
            if (tally[key].examples.length < 6) tally[key].examples.push(detail);
        }
    };

    const runs = [];
    for (const arch of ARCHETYPES) {
        const perArch = { key: arch.key, name: arch.name, blurb: arch.blurb, seeds: [] };
        for (let seed = 0; seed < SEEDS; seed++) {
            const r = rng(seed * 7919 + 13);
            const pid = `${arch.key}-${seed}`;
            const history = [];
            const hourlyHistory = [];
            const days = [];
            for (let d = 0; d < DAYS; d++) {
                const userHourly = arch.day(r, d);
                const total = sum(userHourly);
                const baseline = baselineSteps(history, cfg);
                const date = `2026-08-${String(24 + d).padStart(2, '0')}`;
                const threshold = burstThreshold(baseline, cfg);
                const walkHabit = walkHabitFor(hourlyHistory, threshold, cfg);
                const plan = adaptivePlan({ participantId: pid, dateLocal: date, userHourly, baseline, walkHabit }, cfg);
                const w = walkDay(userHourly, plan);

                const walkHours = [];
                for (let h = 6; h <= 20; h++) if ((userHourly[h] || 0) >= threshold) walkHours.push(h);

                const label = `${arch.name} seed ${seed} day ${d + 1}`;
                const idx = (h) => h - 6;

                record('H1', Math.max(...w.gaps) <= cfg.maxLead, `${label}: +${Math.max(...w.gaps)}`);
                record('H2', Math.min(...w.gaps) >= -cfg.maxTrail, `${label}: ${Math.min(...w.gaps)}`);
                record('H3', plan.every((v) => v >= 0), `${label}: negative hour`);
                const replay = adaptivePlan({ participantId: pid, dateLocal: date, userHourly, baseline, walkHabit }, cfg);
                record('H4', replay.join() === plan.join(), `${label}: replay differs`);

                const ratio = baseline > 0 ? total / baseline : 1;
                const won = w.user > w.companion;

                if (ratio <= 0.8) {
                    const ahead = w.gaps.slice(1).filter((g) => g > 0).length / (w.gaps.length - 1);
                    record('B1', ahead >= 0.7, `${label}: companion ahead only ${Math.round(ahead * 100)}%`);
                }
                if (!won) {
                    record('B2', w.companion - w.user <= cfg.maxLead, `${label}: lost by ${w.companion - w.user}`);
                }
                if (walkHours.length > 0) {
                    const at = walkHours[0];
                    record('B3', w.gaps[idx(at)] < 0, `${label}: gap ${w.gaps[idx(at)]} after a ${userHourly[at]}-step hour`);
                    if (at + 1 <= 20) {
                        record('B4', w.gaps[idx(at + 1)] < 0,
                            `${label}: walk at ${at}:00 was level again by ${at + 2}:00`);
                    }
                }
                if (ratio >= 1.2) record('B5', won, `${label}: ${total} vs baseline ${Math.round(baseline)} and lost`);
                if (ratio <= 1.0 && walkHours.length === 0) {
                    record('B6', !won, `${label}: coasted at ${Math.round(ratio * 100)}% of usual and won`);
                }
                if (ratio >= 1.0) {
                    record('B7', won,
                        `${label}: finished at ${Math.round(ratio * 100)}% of usual and still lost`);
                }

                for (let h = 14; h <= 19; h++) {
                    const quiet = (userHourly[h] || 0) < 150;
                    const leading = w.gaps[idx(h - 1)] < -80;
                    if (quiet && leading) {
                        record('B9', w.gaps[idx(h)] > w.gaps[idx(h - 1)],
                            `${label}: gap stuck at ${w.gaps[idx(h)]} through ${h}:00 while sitting still`);
                    }
                }
                if (total > 500) {
                    let run = 1;
                    let worst = 1;
                    let worstAt = 0;
                    for (let i = 2; i < w.gaps.length; i++) {
                        const moving = (userHourly[i + 6] || 0) >= 150 && (userHourly[i + 5] || 0) >= 150;
                        const tailgating = w.gaps[i] > 0 && w.gaps[i] < cfg.maxLead - 20;
                        run = w.gaps[i] === w.gaps[i - 1] && moving && tailgating ? run + 1 : 1;
                        if (run > worst) {
                            worst = run;
                            worstAt = i + 6;
                        }
                    }
                    record('B8', worst < 3, `${label}: gap held at ${w.gaps[worstAt - 6]} for ${worst} hours of walking`);
                }

                days.push({
                    day: d + 1,
                    total,
                    baseline: Math.round(baseline),
                    companion: w.companion,
                    won,
                    gaps: w.gaps,
                    userCum: w.userCum,
                    compCum: w.compCum,
                    walkHours,
                });
                history.push(total);
                hourlyHistory.push(userHourly);
            }
            perArch.seeds.push({ seed, days });
        }
        runs.push(perArch);
    }
    return { tally, runs };
}

const { tally, runs } = evaluate();

if (require.main === module) {
    console.log(`\nPacing sweep — ${ARCHETYPES.length} archetypes x ${SEEDS} participants x ${DAYS} days\n`);
    let hardFail = 0;
    for (const c of CONDITIONS) {
        const t = tally[c.key];
        const n = t.pass + t.fail;
        const pct = n ? ((100 * t.pass) / n).toFixed(1) : '--';
        const mark = t.fail === 0 ? 'PASS' : c.hard ? 'FAIL' : 'WARN';
        if (t.fail > 0 && c.hard) hardFail += 1;
        console.log(`  [${mark}] ${c.key} ${c.label.padEnd(52)} ${String(t.pass).padStart(5)}/${String(n).padEnd(5)} ${pct}%`);
        for (const e of t.examples) console.log(`         ${e}`);
    }
    console.log('\n  Win rate by archetype (10-day study):');
    for (const a of runs) {
        const all = a.seeds.flatMap((s) => s.days);
        const wins = all.filter((d) => d.won).length;
        const last = a.seeds.map((s) => s.days[s.days.length - 1].baseline);
        console.log(
            `    ${a.name.padEnd(20)} ${String(Math.round((100 * wins) / all.length)).padStart(3)}% of days won` +
            `   final baseline ${Math.round(last.reduce((x, y) => x + y, 0) / last.length)}`
        );
    }
    console.log(hardFail ? '\n  HARD INVARIANT FAILURES PRESENT\n' : '\n  All hard invariants hold.\n');
}

module.exports = { tally, runs, CONDITIONS, ARCHETYPES, DAYS, SEEDS };
