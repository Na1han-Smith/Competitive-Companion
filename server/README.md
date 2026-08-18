# Companion Server

Backend API for the Competitive Companion study (final-year SENG402): each
participant races a virtual walking companion on daily step count. Phones sync
real steps here; the server paces the companion against them (per study arm —
GA predetermined, GB adaptive, GC adaptive + chat), generates its messages via
an LLM, and stores the nightly reflections. Node + Express + SQLite, deployed
to the UC VM behind nginx on port 443.

## Architecture

```
React Native app (participant phones)
        │  HTTPS
        ▼
     nginx (443, TLS)  ──►  this Node/Express app (127.0.0.1:3000)
                                    ├─ SQLite  (companion.db)
                                    └─ OpenRouter LLM (companion messages)
```

## Layout

```
server.js            entry point (loads .env, starts src/app)
src/
  app.js             express assembly + error handler
  config.js          all env vars, validated at boot
  studyday.js        NZ dates / study window
  data/db.js         all SQL
  companion/         pacing.js (pure maths) · steps.js (apply+store) · message.js (LLM)
  routes/            middleware.js · health · enroll · sync · companion · reflection
test/pacing.test.js  pure-logic tests (no database)
analysis.sql         queries to run against a DB snapshot
companion_schema.png database schema diagram
```

## Run locally

```bash
npm install
npm start                 # http://127.0.0.1:3000/health
npm test                  # pacing + date tests, needs no database
```

Needs a `.env` (copy `.env.example`, fill in values). Tables are only ever
created, never altered, so after any schema change stop the service and delete
`companion.db`, `companion.db-wal` and `companion.db-shm` — the next start
rebuilds them. All data comes from real devices syncing real steps.

## Deploy

Push to `main`; a GitLab Runner on the VM pulls, installs and restarts the
`companion` service. Config comes from CI/CD variables written into `.env` on
deploy. `better-sqlite3` compiles natively, so the VM needs `build-essential`
and `python3`.

## Analysis

No study data is exposed over HTTP. Snapshot the DB over SSH and query it
locally — see the header of `analysis.sql` for the exact commands.

## Daily rhythm

The app schedules three local notifications a day: 09:00 and 14:00 (each jittered
by up to ±20 minutes) and 21:00 exactly. Opening the app in a new slot pulls one
companion message — morning is encouragement, midday reports the step difference,
evening announces the winner and prompts the reflection.

21:00 also settles the day. The first sync at or after 21:00 writes
`locked_user_steps` / `locked_companion_steps` into `day_log`; from then until
midnight the companion matches every further user step exactly, so totals keep
climbing in step history but the winner cannot change.

## Notes

- Binds to `127.0.0.1` only; nginx is the public entry point.
- Never commit `.env` or the SQLite files (see `.gitignore`).
