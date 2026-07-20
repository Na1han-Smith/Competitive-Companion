// Fills the database with realistic fake study data. > npm run seed
// claude Opus 4.8 used to help create a seed file

require("dotenv").config();
const { randomUUID } = require("crypto");
const db = require("../src/data/db");
const sd = require("../src/studyday");
const { recomputeCompanionSteps } = require("../src/companion/steps");
const DAYS = Math.min(Number(process.argv[2]) || sd.STUDY_DAYS, sd.STUDY_DAYS);
const END_OF_DAY_MIN = 23 * 60;

function addDays(dateLocal, n) {
    return new Date(Date.parse(`${dateLocal}T00:00:00Z`) + n * 86400000)
        .toISOString()
        .slice(0, 10);
}

function dailyTotal(day) {
    const base = 6000 + Math.round(Math.random() * 2500);
    return day % 4 === 0 ? base + 4000 + Math.round(Math.random() * 1500) : base;
}

const NUDGES = [
    "Morning. I'm already moving — your turn.",
    "Halfway through the day and I'm not slowing down.",
    "Good effort today, you pushed me.",
];
const REPLIES = ["give me till lunch", "almost got you", "not today mate", "watch me"];

for (const group of ["GA", "GB", "GC"]) {
    const id = randomUUID();
    db.createParticipant(id, `test-${group.toLowerCase()}`, group);
    for (let day = 1; day <= DAYS; day++) {
        const date = addDays(sd.STUDY_START_DATE, day - 1);
        db.recordUserSteps(id, date, dailyTotal(day));
        const opens = 1 + Math.floor(Math.random() * 4);
        const sent = group === "GC" ? Math.floor(Math.random() * 3) : 0;
        db.recordUsage(id, date, {
            appOpens: opens,
            messagesSent: sent,
            secondsOnApp: opens * (30 + Math.floor(Math.random() * 90)),
            secondsOnFeed: sent * (20 + Math.floor(Math.random() * 40)),
        });
        db.addMessage(id, "companion", NUDGES[day % NUDGES.length]);
        for (let i = 0; i < sent; i++) {
            db.addMessage(id, "user", REPLIES[Math.floor(Math.random() * REPLIES.length)]);
        }
    }
    recomputeCompanionSteps({ id, study_group: group }, sd.STUDY_START_DATE, END_OF_DAY_MIN);
    const log = db.getDayLog(id);
    const wins = log.filter((d) => d.user_steps > d.companion_steps).length;
    const opens = log.reduce((a, d) => a + d.app_opens, 0);
    const sent = log.reduce((a, d) => a + d.messages_sent, 0);
    console.log(
        `${group}  ${id}  ${log.length} days, user won ${wins}, ${opens} check-ins, ${sent} messages sent`
    );
}

console.log(`\nSeeded from ${sd.STUDY_START_DATE}. Open companion.db in WebStorm to browse.`);
