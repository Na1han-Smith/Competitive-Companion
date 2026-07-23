'use strict';

/** Trim, lowercase, spaces to hyphens. Apply to survey entries too before matching. */
function normaliseNickname(s) {
    return String(s ?? '').trim().toLowerCase().replace(/\s+/g, '-');
}

/** Letters, digits and hyphens, 2-32 characters. Deliberately permissive. */
function isValidNickname(s) {
    return /^[a-z0-9][a-z0-9-]{1,31}$/.test(s);
}

module.exports = { normaliseNickname, isValidNickname };
