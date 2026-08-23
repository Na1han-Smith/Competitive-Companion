'use strict';

const Database = require('better-sqlite3');
const { config } = require('../config');
const { PACING_VERSION } = require('../companion/pacing');
const db = new Database(config.dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// --- creating tables ----------------------------------------------------------
db.exec(`
CREATE TABLE IF NOT EXISTS participants (
  id           TEXT PRIMARY KEY,
  nickname     TEXT NOT NULL UNIQUE,
  study_group  TEXT NOT NULL CHECK (study_group IN ('GA','GB','GC')),
  baseline_steps INTEGER,
  enrolled_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS day_log (
  participant_id   TEXT    NOT NULL REFERENCES participants(id),
  date_local       TEXT    NOT NULL,
  user_steps       INTEGER NOT NULL DEFAULT 0,
  companion_steps  INTEGER NOT NULL DEFAULT 0,
  score_checkins   INTEGER NOT NULL DEFAULT 0,
  messages_sent    INTEGER NOT NULL DEFAULT 0,
  seconds_on_feed  INTEGER NOT NULL DEFAULT 0,
  nudged                  INTEGER NOT NULL DEFAULT 0,
  results_message         TEXT,
  locked_user_steps       INTEGER,
  locked_companion_steps  INTEGER,
  user_hourly      TEXT,
  companion_hourly TEXT,
  pacing_version   INTEGER,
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

CREATE TABLE IF NOT EXISTS pending_messages (
  participant_id  TEXT    NOT NULL REFERENCES participants(id),
  date_local      TEXT    NOT NULL,
  slot            TEXT    NOT NULL,
  content         TEXT    NOT NULL,
  replies         TEXT,
  created_at      INTEGER NOT NULL,
  PRIMARY KEY (participant_id, date_local, slot)
);

CREATE TABLE IF NOT EXISTS reflections (
  participant_id  TEXT    NOT NULL REFERENCES participants(id),
  date_local      TEXT    NOT NULL,
  d1              INTEGER NOT NULL CHECK (d1 BETWEEN 1 AND 7),
  d2              INTEGER NOT NULL CHECK (d2 BETWEEN 1 AND 7),
  d3              INTEGER NOT NULL CHECK (d3 BETWEEN 1 AND 7),
  d4              INTEGER NOT NULL CHECK (d4 BETWEEN 1 AND 7),
  d5              INTEGER NOT NULL CHECK (d5 BETWEEN 1 AND 7),
  d6              INTEGER NOT NULL CHECK (d6 BETWEEN 1 AND 7),
  d7              TEXT,
  d8              TEXT    NOT NULL DEFAULT '[]',
  d9              TEXT,
  submitted_at    INTEGER NOT NULL,
  PRIMARY KEY (participant_id, date_local)
);
`);

{
    const cols = db.prepare('PRAGMA table_info(participants)').all().map((c) => c.name);
    if (!cols.includes('baseline_steps')) {
        db.exec('ALTER TABLE participants ADD COLUMN baseline_steps INTEGER');
    }
}

const LEGACY_COLUMN = 'app_opens';

{
    const cols = db.prepare('PRAGMA table_info(day_log)').all().map((c) => c.name);
    if (!cols.includes('score_checkins')) {
        db.exec('ALTER TABLE day_log ADD COLUMN score_checkins INTEGER NOT NULL DEFAULT 0');
    }
    if (!cols.includes('results_message')) {
        db.exec('ALTER TABLE day_log ADD COLUMN results_message TEXT');
    }
    if (!cols.includes('nudged')) {
        db.exec('ALTER TABLE day_log ADD COLUMN nudged INTEGER NOT NULL DEFAULT 0');
    }
    if (!cols.includes('locked_user_steps')) {
        db.exec('ALTER TABLE day_log ADD COLUMN locked_user_steps INTEGER');
        db.exec('ALTER TABLE day_log ADD COLUMN locked_companion_steps INTEGER');
    }
    if (!cols.includes('user_hourly')) {
        db.exec('ALTER TABLE day_log ADD COLUMN user_hourly TEXT');
        db.exec('ALTER TABLE day_log ADD COLUMN companion_hourly TEXT');
        db.exec('ALTER TABLE day_log ADD COLUMN pacing_version INTEGER');
    }
    if (cols.includes(LEGACY_COLUMN)) {
        try {
            db.exec(`ALTER TABLE day_log DROP COLUMN ${LEGACY_COLUMN}`);
        } catch (err) {
            // SQLite < 3.35 cannot drop a column; blank it so it cannot be mistaken for data.
            db.exec(`UPDATE day_log SET ${LEGACY_COLUMN} = 0 WHERE ${LEGACY_COLUMN} <> 0`);
            console.warn(`Could not drop day_log.${LEGACY_COLUMN}, zeroed it instead:`, err.message);
        }
    }
}

function transaction(fn) {
    return db.transaction(fn);
}

// --- participants ----------------------------------------------------------
const _insertParticipant = db.prepare(
    `INSERT INTO participants (id, nickname, study_group, baseline_steps, enrolled_at)
     VALUES (?, ?, ?, ?, ?)`
);
const _getParticipant = db.prepare('SELECT * FROM participants WHERE id = ?');
const _getByNickname = db.prepare('SELECT * FROM participants WHERE nickname = ?');

function createParticipant(id, nickname, group, baselineSteps = null) {
    _insertParticipant.run(id, nickname, group, baselineSteps, Date.now());
}
function getParticipant(id) {
    return _getParticipant.get(id);
}
function getParticipantByNickname(nickname) {
    return _getByNickname.get(nickname);
}

// --- day_log ---------------------------------------------------------------
const _upsertUserSteps = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, user_steps, user_hourly, updated_at)
  VALUES (@participantId, @dateLocal, @userSteps, @userHourly, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    user_steps = excluded.user_steps,
    user_hourly = COALESCE(excluded.user_hourly, day_log.user_hourly),
    updated_at = excluded.updated_at
`);

const _upsertCompanionSteps = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, companion_steps, companion_hourly,
                       pacing_version, updated_at)
  VALUES (@participantId, @dateLocal, @companionSteps, @companionHourly,
          @pacingVersion, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    companion_steps = excluded.companion_steps,
    companion_hourly = excluded.companion_hourly,
    pacing_version = excluded.pacing_version,
    updated_at = excluded.updated_at
`);

const _bumpUsage = db.prepare(`
  INSERT INTO day_log (participant_id, date_local, score_checkins, messages_sent,
                       seconds_on_feed, updated_at)
  VALUES (@participantId, @dateLocal, @scoreCheckins, @messagesSent,
          @secondsOnFeed, @updatedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    score_checkins  = day_log.score_checkins  + excluded.score_checkins,
    messages_sent   = day_log.messages_sent   + excluded.messages_sent,
    seconds_on_feed = day_log.seconds_on_feed + excluded.seconds_on_feed,
    updated_at      = excluded.updated_at
`);

/** The only writer of user_steps. */
function recordUserSteps(participantId, dateLocal, userSteps, userHourly) {
    _upsertUserSteps.run({
        participantId,
        dateLocal,
        userSteps,
        userHourly: Array.isArray(userHourly) ? JSON.stringify(userHourly) : null,
        updatedAt: Date.now(),
    });
}

/** The only writer of companion_steps. */
function recordCompanionSteps(participantId, dateLocal, companionSteps, companionHourly) {
    _upsertCompanionSteps.run({
        participantId,
        dateLocal,
        companionSteps,
        companionHourly: Array.isArray(companionHourly) ? JSON.stringify(companionHourly) : null,
        pacingVersion: PACING_VERSION,
        updatedAt: Date.now(),
    });
}

/** Usage counters accumulate rather than overwrite. */
function recordUsage(participantId, dateLocal, {
    scoreCheckins = 0, messagesSent = 0, secondsOnFeed = 0,
} = {}) {
    _bumpUsage.run({
        participantId, dateLocal,
        scoreCheckins, messagesSent, secondsOnFeed,
        updatedAt: Date.now(),
    });
}

const _saveResultsMessage = db.prepare(
    'UPDATE day_log SET results_message = ?, updated_at = ? WHERE participant_id = ? AND date_local = ? AND results_message IS NULL'
);
const _getResultsMessage = db.prepare(
    'SELECT results_message FROM day_log WHERE participant_id = ? AND date_local = ?'
);

function saveResultsMessage(participantId, dateLocal, text) {
    _saveResultsMessage.run(text, Date.now(), participantId, dateLocal);
}

function getResultsMessage(participantId, dateLocal) {
    return _getResultsMessage.get(participantId, dateLocal)?.results_message ?? null;
}

const _markNudged = db.prepare(
    'UPDATE day_log SET nudged = 1, updated_at = ? WHERE participant_id = ? AND date_local = ?'
);

function markNudged(participantId, dateLocal) {
    _markNudged.run(Date.now(), participantId, dateLocal);
}

const _lockResult = db.prepare(`
  UPDATE day_log
     SET locked_user_steps = @userSteps,
         locked_companion_steps = @companionSteps,
         updated_at = @updatedAt
   WHERE participant_id = @participantId
     AND date_local = @dateLocal
     AND locked_user_steps IS NULL
`);

function lockResult(participantId, dateLocal, userSteps, companionSteps) {
    _lockResult.run({
        participantId, dateLocal, userSteps, companionSteps, updatedAt: Date.now(),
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

const _getWins = db.prepare(`
  SELECT
    SUM(CASE WHEN user_steps > companion_steps THEN 1 ELSE 0 END) AS player,
    SUM(CASE WHEN companion_steps > user_steps THEN 1 ELSE 0 END) AS companion
  FROM day_log
  WHERE participant_id = ? AND user_steps > 0
    AND (date_local < ? OR locked_user_steps IS NOT NULL)
`);

function getWins(participantId, beforeDate) {
    const row = _getWins.get(participantId, beforeDate);
    return { player: row?.player ?? 0, companion: row?.companion ?? 0 };
}

// --- pending messages ------------------------------------------------------
const _savePending = db.prepare(`
  INSERT INTO pending_messages (participant_id, date_local, slot, content, replies, created_at)
  VALUES (@participantId, @dateLocal, @slot, @content, @replies, @createdAt)
  ON CONFLICT(participant_id, date_local, slot) DO UPDATE SET
    content = excluded.content,
    replies = excluded.replies,
    created_at = excluded.created_at
`);
const _getPending = db.prepare(
    'SELECT content, replies FROM pending_messages WHERE participant_id = ? AND date_local = ? AND slot = ?'
);
const _clearPending = db.prepare(
    'DELETE FROM pending_messages WHERE participant_id = ? AND date_local = ? AND slot = ?'
);

/** A message written in advance, so a notification can carry its actual text. */
function savePending(participantId, dateLocal, slot, content, replies) {
    _savePending.run({
        participantId, dateLocal, slot, content,
        replies: Array.isArray(replies) && replies.length ? JSON.stringify(replies) : null,
        createdAt: Date.now(),
    });
}

function getPending(participantId, dateLocal, slot) {
    const row = _getPending.get(participantId, dateLocal, slot);
    if (!row) return null;
    let replies = null;
    try {
        const parsed = row.replies ? JSON.parse(row.replies) : null;
        replies = Array.isArray(parsed) ? parsed : null;
    } catch {
        replies = null;
    }
    return { content: row.content, replies };
}

function clearPending(participantId, dateLocal, slot) {
    _clearPending.run(participantId, dateLocal, slot);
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

// --- reflections -----------------------------------------------------------
const _upsertReflection = db.prepare(`
  INSERT INTO reflections (participant_id, date_local, d1, d2, d3, d4, d5, d6,
                           d7, d8, d9, submitted_at)
  VALUES (@participantId, @dateLocal, @d1, @d2, @d3, @d4, @d5, @d6,
          @d7, @d8, @d9, @submittedAt)
  ON CONFLICT(participant_id, date_local) DO UPDATE SET
    d1 = excluded.d1, d2 = excluded.d2, d3 = excluded.d3,
    d4 = excluded.d4, d5 = excluded.d5, d6 = excluded.d6,
    d7 = excluded.d7, d8 = excluded.d8, d9 = excluded.d9,
    submitted_at = excluded.submitted_at
`);

const _getReflection = db.prepare(
    'SELECT * FROM reflections WHERE participant_id = ? AND date_local = ?'
);

/** Resubmitting the same day overwrites the earlier answers. */
function saveReflection(participantId, dateLocal, answers) {
    _upsertReflection.run({
        participantId, dateLocal, ...answers,
        d8: JSON.stringify(answers.d8),
        submittedAt: Date.now(),
    });
    return _getReflection.get(participantId, dateLocal);
}

function getReflection(participantId, dateLocal) {
    return _getReflection.get(participantId, dateLocal);
}

module.exports = {
    transaction,
    createParticipant, getParticipant, getParticipantByNickname,
    recordUserSteps, recordCompanionSteps, recordUsage, lockResult, markNudged,
    saveResultsMessage, getResultsMessage,
    getDay, getDayLog, getWins,
    savePending, getPending, clearPending,
    addMessage, recentMessages, messageHistory,
    saveReflection, getReflection,
};
