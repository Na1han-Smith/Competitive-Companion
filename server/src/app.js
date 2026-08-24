'use strict';

const express = require('express');
const app = express();

app.use(express.json());
app.use(require('./routes/health'));
app.use(require('./routes/privacy'));
app.use(require('./routes/enroll'));
app.use(require('./routes/sync'));
app.use(require('./routes/companion'));
app.use(require('./routes/reflection'));

app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: 'internal error' });
});

module.exports = app;
