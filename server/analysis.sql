
-- 1. Primary outcome: steps by study group -----------------------------------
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
-- messages_sent is the evidence that GC actually used the interactive feature.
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
-- Anyone whose last sync is not recent has probably stopped using the app.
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


-- 6. Free-text replies — screen these for identifying details before analysis -
SELECT
  p.nickname,
  p.study_group,
  datetime(m.created_at / 1000, 'unixepoch') AS sent_utc,
  m.content
FROM messages m
JOIN participants p ON p.id = m.participant_id
WHERE m.role = 'user'
ORDER BY m.created_at;
