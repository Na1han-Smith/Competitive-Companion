'use strict';

const db = require('../data/db');

const asyncRoute = (fn) => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

function requireParticipant(req, res, next) {
    const id = req.body?.participantId;
    if (!id) return res.status(400).json({ error: 'participantId required' });
    const p = db.getParticipant(id);
    if (!p) return res.status(404).json({ error: 'unknown participant' });
    req.participant = p;
    next();
}

module.exports = { asyncRoute, requireParticipant };
