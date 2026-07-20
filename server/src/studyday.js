'use strict';

const { config } = require('./config');

const STUDY_TZ = config.study.timezone;
const STUDY_START_DATE = config.study.startDate;
const STUDY_DAYS = config.study.days;

const FMT = new Intl.DateTimeFormat('en-CA', {
    timeZone: STUDY_TZ,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** NZ-local date string and minutes-past-midnight for an instant. */
function localParts(d = new Date()) {
    const p = Object.fromEntries(FMT.formatToParts(d).map((x) => [x.type, x.value]));
    return {
        date: `${p.year}-${p.month}-${p.day}`,
        minutes: Number(p.hour) * 60 + Number(p.minute),
    };
}

/** Today's date in NZ, as YYYY-MM-DD. */
function todayLocal(d = new Date()) {
    return localParts(d).date;
}

/** Minutes past NZ-local midnight right now. */
function minutesNowLocal(d = new Date()) {
    return localParts(d).minutes;
}

/** Whole days between two YYYY-MM-DD strings (parsed as UTC, so DST-safe). */
function daysBetween(a, b) {
    return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

/** 1-based study day for a date. Day 1 is STUDY_START_DATE. */
function dayNumber(dateLocal) {
    return daysBetween(STUDY_START_DATE, dateLocal) + 1;
}

/** True if the date falls inside the study window. */
function isStudyDate(dateLocal) {
    const n = dayNumber(dateLocal);
    return Number.isInteger(n) && n >= 1 && n <= STUDY_DAYS;
}

/** True once a date is in the past — its totals are final. */
function isComplete(dateLocal, now = new Date()) {
    return daysBetween(dateLocal, todayLocal(now)) > 0;
}

/** Basic shape check so a bad string never reaches the database. */
function isValidDateString(s) {
    return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

module.exports = {
    STUDY_START_DATE, STUDY_DAYS,
    todayLocal, minutesNowLocal, daysBetween,
    dayNumber, isStudyDate, isComplete, isValidDateString,
};
