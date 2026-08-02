
-- 1. Primary outcome: steps by study group -----------------------------------

-- study_group  participants  days_logged  avg_user_steps  avg_companion_steps  days_user_won
-- GA           2             16           7672            8105                 8
-- GB           2             20           7887            7475                 7
-- GC           2             19           7429            6916                 6

SELECT
  p.study_group,
  COUNT(DISTINCT p.id)                                             AS participants,
  COUNT(d.date_local)                                              AS days_logged,
  ROUND(AVG(d.user_steps))                                         AS avg_user_steps,
  ROUND(AVG(d.companion_steps))                                    AS avg_companion_steps,
  SUM(CASE WHEN d.user_steps > d.companion_steps THEN 1 ELSE 0 END) AS days_user_won
FROM participants p
LEFT JOIN day_log d ON d.participant_id = p.id AND d.user_steps > 0
GROUP BY p.study_group
ORDER BY p.study_group;


-- 2. Secondary outcome: engagement by group ----------------------------------

-- study_group  check_ins  messages_sent  minutes_on_app  minutes_on_feed  avg_check_ins_per_day
-- GA           44         0              53              0                2.75
-- GB           47         0              68              0                2.35
-- GC           40         7              55              6                2.11

SELECT
  p.study_group,
  SUM(d.app_opens)                       AS check_ins,
  SUM(d.messages_sent)                   AS messages_sent,
  ROUND(SUM(d.seconds_on_app)  / 60.0)   AS minutes_on_app,
  ROUND(SUM(d.seconds_on_feed) / 60.0)   AS minutes_on_feed,
  ROUND(AVG(d.app_opens), 2)             AS avg_check_ins_per_day
FROM participants p
LEFT JOIN day_log d ON d.participant_id = p.id
GROUP BY p.study_group
ORDER BY p.study_group;


-- 3. One row per participant — join to survey responses on nickname ----------

-- nickname     id    study_group  days_logged  avg_user_steps  best_day  check_ins  messages_sent
-- swift-otter  ga-1  GA           10           8889            11727     28         0
-- brave-kea    ga-2  GA           6            5643            8228      16         0
-- lucky-tui    gb-1  GB           10           8257            10505     29         0
-- ...

SELECT
  p.nickname,
  p.id,
  p.study_group,
  COUNT(d.date_local)       AS days_logged,
  ROUND(AVG(d.user_steps))  AS avg_user_steps,
  MAX(d.user_steps)         AS best_day,
  SUM(d.app_opens)          AS check_ins,
  SUM(d.messages_sent)      AS messages_sent
FROM participants p
LEFT JOIN day_log d ON d.participant_id = p.id AND d.user_steps > 0
GROUP BY p.id, p.nickname, p.study_group
ORDER BY p.study_group, p.id;


-- 4. Daily means by group — the shape for a steps-over-time chart -------------

-- date_local  study_group  n  avg_user_steps
-- 2026-08-24  GA           2  6480
-- 2026-08-24  GB           2  7172
-- ...
-- 2026-08-27  GA           2  9769   ← everyone's "big day 4"
-- ...
-- 2026-08-30  GA           1  7490   ← n drops to 1: brave-kea gone

SELECT
  d.date_local,
  p.study_group,
  COUNT(*)                  AS n,
  ROUND(AVG(d.user_steps))  AS avg_user_steps
FROM day_log d
JOIN participants p ON p.id = d.participant_id
WHERE d.user_steps > 0
GROUP BY d.date_local, p.study_group
ORDER BY d.date_local, p.study_group;


-- 5. Compliance check — run this DURING the study ----------------------------

-- nickname     study_group  days_with_steps  last_day_synced  last_write_utc
-- brave-kea    GA           6                2026-08-29       2026-08-29 21:59:00
-- sunny-moth   GC           9                2026-09-01       2026-09-01 20:18:00
-- calm-weka    GB           10               2026-09-02       ...

SELECT
  p.nickname,
  p.study_group,
  COUNT(d.date_local)                              AS days_with_steps,
  MAX(d.date_local)                                AS last_day_synced,
  datetime(MAX(d.updated_at) / 1000, 'unixepoch')  AS last_write_utc
FROM participants p
LEFT JOIN day_log d ON d.participant_id = p.id AND d.user_steps > 0
GROUP BY p.id, p.nickname, p.study_group
ORDER BY last_day_synced;


-- 6. Free-text replies — screen these for identifying details before analysis

-- nickname     study_group  sent_utc             content
-- sunny-moth   GC           2026-08-25 21:57:00  not today mate
-- keen-pukeko  GC           2026-08-29 21:25:00  give me till lunch
-- ...

SELECT
  p.nickname,
  p.study_group,
  datetime(m.created_at / 1000, 'unixepoch') AS sent_utc,
  m.content
FROM messages m
JOIN participants p ON p.id = m.participant_id
WHERE m.role = 'user'
ORDER BY m.created_at;


-- 7. Daily reflection scales by group ----------------------------------------

-- study_group  responses  avg_d1  avg_d2  avg_d3  avg_d4  avg_d5  avg_d6
-- GA           14         5.21    4.86    5.07    4.64    5.00    2.14
-- GB           17         5.53    5.29    5.65    5.12    5.41    1.94
-- GC           12         4.92    3.75    4.17    3.83    4.58    2.50

SELECT
  p.study_group,
  COUNT(*)              AS responses,
  ROUND(AVG(r.d1), 2)   AS avg_d1,
  ROUND(AVG(r.d2), 2)   AS avg_d2,
  ROUND(AVG(r.d3), 2)   AS avg_d3,
  ROUND(AVG(r.d4), 2)   AS avg_d4,
  ROUND(AVG(r.d5), 2)   AS avg_d5,
  ROUND(AVG(r.d6), 2)   AS avg_d6
FROM reflections r
JOIN participants p ON p.id = r.participant_id
GROUP BY p.study_group
ORDER BY p.study_group;


-- 8. D8 factor frequencies — d8 is a JSON array, so unpack it with json_each --

-- factor                     times_selected  participants
-- Weather                    19              6
-- Tiredness or low energy    14              5
-- Work or university schedule 11             4
-- ...

SELECT
  j.value                       AS factor,
  COUNT(*)                      AS times_selected,
  COUNT(DISTINCT r.participant_id) AS participants
FROM reflections r, json_each(r.d8) j
GROUP BY j.value
ORDER BY times_selected DESC;


-- 9. Reflection compliance — who is skipping the daily survey ----------------

SELECT
  p.nickname,
  p.study_group,
  COUNT(r.date_local) AS reflections_submitted,
  MAX(r.date_local)   AS last_submitted
FROM participants p
LEFT JOIN reflections r ON r.participant_id = p.id
GROUP BY p.id, p.nickname, p.study_group
ORDER BY reflections_submitted;
