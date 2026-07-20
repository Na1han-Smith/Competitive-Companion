'use strict';

const db = require('../data/db');

// Express 4 doesn't catch rejected promises from async handlers.
const asyncRoute = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

// Sets req.participant, or ends the request with 400/404.
function requireParticipant(req, res, next) {
    const id = req.body?.participantId;
    if (!id) return res.status(400).json({ error: 'participantId required' });
    const p = db.getParticipant(id);
    if (!p) return res.status(404).json({ error: 'unknown participant' });
    req.participant = p;
    next();
}

module.exports = { asyncRoute, requireParticipant };
