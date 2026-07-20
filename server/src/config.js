'use strict';

const path = require('path');
const PLACEHOLDER_START_DATE = '2026-07-27';
const config = {
    port: Number(process.env.PORT || 3000),
    nodeEnv: process.env.NODE_ENV || 'development',
    dbPath: process.env.DB_PATH || path.join(__dirname, '..', 'companion.db'),
    maxMessagesPerDay: Number(process.env.MAX_MESSAGES_PER_DAY || 50),
    study: {
        timezone: 'Pacific/Auckland',
        startDate: process.env.STUDY_START_DATE || PLACEHOLDER_START_DATE,
        days: Number(process.env.STUDY_DAYS || 10),
    },
    groupPasswords: {
        GA: process.env.GROUP_PW_GA,
        GB: process.env.GROUP_PW_GB,
        GC: process.env.GROUP_PW_GC,
    },
    openRouter: {
        apiKey: process.env.OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
    },
};

function problems() {
    const errs = [];

    if (!process.env.STUDY_START_DATE) {
        errs.push(`STUDY_START_DATE is not set (would fall back to ${PLACEHOLDER_START_DATE}, and /sync rejects every date outside that window)`);
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(config.study.startDate)) {
        errs.push(`STUDY_START_DATE must be YYYY-MM-DD, got "${config.study.startDate}"`);
    }

    if (!Number.isInteger(config.study.days) || config.study.days < 1) {
        errs.push(`STUDY_DAYS must be a positive whole number, got "${process.env.STUDY_DAYS}"`);
    }

    for (const g of ['GA', 'GB', 'GC']) {
        if (!config.groupPasswords[g]) errs.push(`GROUP_PW_${g} is not set — nobody could enrol into ${g}`);
    }

    // Duplicates would silently collapse two study arms into one.
    const set = Object.values(config.groupPasswords).filter(Boolean);
    if (new Set(set).size !== set.length) {
        errs.push('GROUP_PW_GA/GB/GC must all be different');
    }

    if (!config.openRouter.apiKey) {
        errs.push('OPENROUTER_API_KEY is not set — every message would use the canned fallback');
    }

    if (!Number.isFinite(config.port) || config.port < 1) {
        errs.push(`PORT must be a number, got "${process.env.PORT}"`);
    }

    if (!Number.isFinite(config.maxMessagesPerDay) || config.maxMessagesPerDay < 1) {
        errs.push(`MAX_MESSAGES_PER_DAY must be a positive number, got "${process.env.MAX_MESSAGES_PER_DAY}"`);
    }

    return errs;
}

/** Prints every problem and exits. Called from server.js only. */
function validate() {
    const errs = problems();
    if (errs.length === 0) return;
    console.error('Configuration problems — refusing to start:');
    for (const e of errs) console.error(`  - ${e}`);
    process.exit(1);
}

module.exports = { config, problems, validate };
