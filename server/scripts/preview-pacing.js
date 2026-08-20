'use strict';
// Claude Opus 5 used to help building the pacing algorithm and this preview-pacing for testing simulations on this pacing algorithm

const { adaptivePlan, gaHourlyPlan, DEFAULT_CONFIG } = require('../src/companion/pacing');

const cfg = DEFAULT_CONFIG;
const baseline = Number(process.argv[2] || cfg.defaultUsual);
const who = process.argv[3] || 'preview';
const SHAPE = [0, 0, 0, 0, 0, 0, 1, 3, 5, 3, 2, 3, 5, 4, 2, 3, 4, 5, 4, 4, 3, 0, 0, 0];
const HOURS = [];
for (let h = 7; h <= 20; h++) HOURS.push(h);

const total = (list) => list.reduce((a, b) => a + b, 0);

function normalDay(steps, lastHour = 23) {
    const weights = SHAPE.map((w, h) => (h > lastHour ? 0 : w));
    const sum = total(weights);
    return weights.map((w) => (w > 0 ? Math.round((steps * w) / sum) : 0));
}

function quietDay(perHour = 120) {
    const day = new Array(24).fill(0);
    for (let h = 7; h <= 20; h++) day[h] = perHour;
    return day;
}

function withWalk(day, hour, steps = 1000) {
    const out = day.slice();
    out[hour] = steps;
    return out;
}

function race(day, label) {
    const plan = adaptivePlan(
        { participantId: who + label, dateLocal: '2026-08-25', userHourly: day, baseline },
        cfg
    );
    let companion = 0;
    let user = 0;
    const gaps = [];
    for (let h = 0; h <= 20; h++) {
        companion += plan[h];
        user += day[h];
        if (h >= 7) gaps.push(companion - user);
    }
    return { gaps, companion, user };
}

function line(label, day) {
    const { gaps, companion, user } = race(day, label);
    const cells = gaps.map((g) => String(g).padStart(6)).join('');
    const winner = user > companion ? 'you win ' : 'they win';
    console.log(`${label.padEnd(26)}${cells}   ${winner} ${String(Math.abs(user - companion)).padStart(4)}`);
}

console.log(`\nAdaptive companion — baseline ${baseline} steps, walk threshold ${
    Math.round(Math.min(Math.max((2 * baseline) / 15, cfg.burstMinSteps), cfg.burstMaxSteps))
} steps in an hour`);
console.log('\nNumbers are the gap at each hour. Negative means you are in front.\n');
console.log(`${''.padEnd(26)}${HOURS.map((h) => String(h).padStart(6)).join('')}`);

line('sitting all day', quietDay());
line('sitting + 10 min walk 9am', withWalk(quietDay(), 9));
line('sitting + 10 min walk 1pm', withWalk(quietDay(), 13));
line('sitting + 10 min walk 6pm', withWalk(quietDay(), 18));
line('a quiet day', normalDay(baseline * 0.6));
line('your usual day', normalDay(baseline));
line('usual + one real walk', withWalk(normalDay(baseline), 13, 1400));
line('a big day', normalDay(baseline * 1.5));
line('big day, finished by 6pm', normalDay(baseline * 1.5, 17));
line('big day, finished by 8pm', normalDay(baseline * 1.5, 19));

console.log('\nWhole-day totals\n');
for (const factor of [0.2, 0.4, 0.6, 0.8, 1, 1.1, 1.3, 1.6, 2]) {
    const steps = Math.round(baseline * factor);
    const { gaps, companion, user } = race(normalDay(steps), 'total' + factor);
    const ahead = Math.round((100 * gaps.filter((g) => g >= 0).length) / gaps.length);
    console.log(
        `${String(steps).padStart(7)} steps  (${String(Math.round(factor * 100)).padStart(3)}% of usual)  ` +
        `companion in front ${String(ahead).padStart(3)}% of the day  ` +
        `${user > companion ? 'you win ' : 'they win'} by ${Math.abs(user - companion)}`
    );
}

const ga = gaHourlyPlan(3, who, cfg);
console.log(`\nStatic companion (GA) for comparison — ${total(ga)} steps, by hour:`);
console.log(HOURS.map((h) => String(ga[h]).padStart(6)).join(''));
console.log();
