'use strict';

// Participant codes are assigned by the researcher before the study and typed
// into the app at enrolment. The server only normalises and validates them, so
// that "Swift Otter", "swift-otter" and " SWIFT-OTTER " all store identically.

/** Trim, lowercase, spaces to hyphens. Apply to survey entries too before matching. */
function normaliseNickname(s) {
    return String(s ?? '').trim().toLowerCase().replace(/\s+/g, '-');
}

/** Letters, digits and hyphens, 2-32 characters. Deliberately permissive. */
function isValidNickname(s) {
    return /^[a-z0-9][a-z0-9-]{1,31}$/.test(s);
}

module.exports = { normaliseNickname, isValidNickname };
