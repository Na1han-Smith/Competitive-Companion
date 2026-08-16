'use strict';

const { Router } = require('express');
const sd = require('../studyday');
const router = Router();

router.get('/', (req, res) => res.send('Companion API is alive.'));
router.get('/health', (req, res) =>
    res.set('Cache-Control', 'no-store').json({
        status: 'ok',
        time: new Date().toISOString(),
        studyDate: sd.todayLocal(),
        studyDay: sd.dayNumber(sd.todayLocal()),
    })
);

module.exports = router;
