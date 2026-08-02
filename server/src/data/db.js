'use strict';

const Database = require('better-sqlite3');
const { config } = require('../config');
const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- creating tables ----------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS participants (
  id           TEXT PRIMARY KEY,
  nickname     TEXT NOT NULL UNIQUE,
  study_group  TEXT NOT NULL CHECK (study_group IN ('GA','GB','GC')),
  enrolled_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS day_log (
  participant_id   TEXT    NOT NULL REFERENCES participants(id),
  date_local       TEXT    NOT NULL,
  user_steps       INTEGER NOT NULL DEFAULT 0,
  companion_steps  INTEGER NOT NULL DEFAULT 0,
  app_opens        INTEGER NOT NULL DEFAULT 0,
  messages_sent    INTEGER NOT NULL DEFAULT 0,
  seconds_on_app   INTEGER NOT NULL DEFAULT 0,
  seconds_on_feed  INTEGER NOT NULL DEFAULT 0,
  updated_at       INTEGER NOT NULL,
  PRIMARY KEY (participant_id, date_local)
);

CREATE TABLE IF NOT EXISTS messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  participant_id  TEXT NOT NULL REFERENCES participants(id),
  role            TEXT NOT NULL CHECK (role IN ('companion','user')),
  content         TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_participant
  ON messages (participant_id, created_at);
`);

function transaction(fn) {
    return db.transaction(fn);
}

// --- participants ----------------------------------------------------------
const _insertParticipant = db.prepare(
    'INSERT INTO participants (id, nickname, study_group, enrolled_at) VALUES (?, ?, ?, ?)'
);
const _getParticipant = db.prepare('SELECT * FROM participants WHERE id = ?');
const _getByNickname = db.prepare('SELECT * FROM participants WHERE nickname = ?');

function createParticipant(id, nickname, group) {
    _insertParticipant.run(id, nickname, group, Date.now());
}
function getParticipant(id) {
    return _getParticipant.get(id);
}
function getParticipantByNickname(nickname) {
    return _getByNickname.get(nickname);
}

// --- day_log ---------------------------------------------------------------
const _upsertUserSteps = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, user_steps, updated_at)
  VALUES (@participantId, @dateLocal, @userSteps, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    user_steps = excluded.user_steps,
    updated_at = excluded.updated_at
`);

const _upsertCompanionSteps = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, companion_steps, updated_at)
  VALUES (@participantId, @dateLocal, @companionSteps, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    companion_steps = excluded.companion_steps,
    updated_at = excluded.updated_at
`);

const _bumpUsage = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, app_opens, messages_sent,
                       seconds_on_app, seconds_on_feed, updated_at)
  VALUES (@participantId, @dateLocal, @appOpens, @messagesSent,
          @secondsOnApp, @secondsOnFeed, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    app_opens       = day_log.app_opens       + excluded.app_opens,
    messages_sent   = day_log.messages_sent   + excluded.messages_sent,
    seconds_on_app  = day_log.seconds_on_app  + excluded.seconds_on_app,
    seconds_on_feed = day_log.seconds_on_feed + excluded.seconds_on_feed,
    updated_at      = excluded.updated_at
`);

/** The only writer of user_steps. */
function recordUserSteps(participantId, dateLocal, userSteps) {
    _upsertUserSteps.run({ participantId, dateLocal, userSteps, updatedAt: Date.now() });
}

/** The only writer of companion_steps. */
function recordCompanionSteps(participantId, dateLocal, companionSteps) {
    _upsertCompanionSteps.run({ participantId, dateLocal, companionSteps, updatedAt: Date.now() });
}

/** Usage counters accumulate rather than overwrite. */
function recordUsage(participantId, dateLocal, {
    appOpens = 0, messagesSent = 0, secondsOnApp = 0, secondsOnFeed = 0,
} = {}) {
    _bumpUsage.run({
        participantId, dateLocal,
        appOpens, messagesSent, secondsOnApp, secondsOnFeed,
        updatedAt: Date.now(),
    });
}

const _getDay = db.prepare(
    'SELECT * FROM day_log WHERE participant_id = ? AND date_local = ?'
);
function getDay(participantId, dateLocal) {
    return _getDay.get(participantId, dateLocal);
}

const _getDayLog = db.prepare(
    'SELECT * FROM day_log WHERE participant_id = ? ORDER BY date_local'
);
function getDayLog(participantId) {
    return _getDayLog.all(participantId);
}

// --- messages --------------------------------------------------------------
const _insertMessage = db.prepare(
    'INSERT INTO messages (participant_id, role, content, created_at) VALUES (?, ?, ?, ?)'
);
const _recentMessages = db.prepare(
    'SELECT role, content FROM messages WHERE participant_id = ? ORDER BY created_at DESC LIMIT ?'
);
const _messageHistory = db.prepare(
    `SELECT id, role, content, created_at FROM messages
     WHERE participant_id = ? ORDER BY created_at DESC LIMIT ?`
);

/** Returns the stored row so callers can echo it to the app. */
function addMessage(participantId, role, content) {
    const createdAt = Date.now();
    const info = _insertMessage.run(participantId, role, content, createdAt);
    return { id: Number(info.lastInsertRowid), role, content, created_at: createdAt };
}

/** Oldest-first, which is the order chat models expect. */
function recentMessages(participantId, limit = 10) {
    return _recentMessages.all(participantId, limit).reverse();
}

/** Oldest-first, for rendering the participant's chat history in the app. */
function messageHistory(participantId, limit = 50) {
    return _messageHistory.all(participantId, limit).reverse();
}

module.exports = {
    transaction,
    createParticipant, getParticipant, getParticipantByNickname,
    recordUserSteps, recordCompanionSteps, recordUsage,
    getDay, getDayLog,
    addMessage, recentMessages, messageHistory,
};
