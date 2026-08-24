'use strict';

const { Router } = require('express');
const router = Router();

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Step Companion — Privacy</title>
<style>
  body { margin: 0 auto; padding: 2rem 1.25rem 4rem; max-width: 40rem; font: 16px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1a1a1a; }
  h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
  h2 { font-size: 1.05rem; margin-top: 2rem; }
  p, li { color: #333; }
  ul { padding-left: 1.25rem; }
  .date { color: #6f6f6f; font-size: 0.9rem; }
  a { color: #0645ad; }
</style>
</head>
<body>
<h1>Step Companion — Privacy</h1>
<p class="date">Last updated 23 August 2026</p>

<p>Step Companion is a research app used in a study run by a final-year engineering student at the
University of Canterbury, New Zealand. It is not a commercial product and is not available to the
public. Taking part is by invitation, and enrolling requires a group password issued by the researcher.</p>

<h2>What the app collects</h2>
<ul>
  <li>Your daily step count, and how those steps were spread across the hours of the day, read from
      Apple Health or Health Connect on your own device.</li>
  <li>The nickname you choose when you enrol, and which study group you are in.</li>
  <li>Your daily reflection answers, including the free-text question.</li>
  <li>The messages the companion sends you and the replies you tap.</li>
  <li>Simple usage counts: how often you open the score view, how long you spend on the companion
      screen, and how many replies you send.</li>
</ul>

<h2>What it does not collect</h2>
<p>The app never asks for your name, email address, phone number or date of birth, and does not
collect your location, contacts, photos, advertising identifiers or any health data other than step
count. Nothing is used for advertising or sold to anyone.</p>

<h2>How your data is identified</h2>
<p>Everything is stored against the nickname you choose, not against your name or your device. You
are asked at enrolment to pick a nickname that does not identify you.</p>

<h2>Where it is stored</h2>
<p>On a University of Canterbury server in New Zealand, reachable only by the researcher and the
academic supervisor.</p>

<h2>The companion's messages</h2>
<p>The companion's messages are written by a language model reached through OpenRouter. To write a
message the app sends that service your step total for the current day, whether you are ahead or
behind, a short description of your recent days, and any replies you have tapped. Your nickname and
any other identifying information are never sent.</p>

<h2>Notifications</h2>
<p>The three daily notifications are scheduled on your own phone. No push service is used and no
device token leaves your device.</p>

<h2>How your data is used</h2>
<p>Only for this research project. Results are reported in aggregate, and no participant is
identifiable in any report.</p>

<h2>Withdrawing</h2>
<p>You can stop at any time, for any reason, without giving a reason. Contact the researcher and your
data will be deleted from the study.</p>

<h2>Contact</h2>
<p><a href="mailto:nathanjds1102@gmail.com">nathanjds1102@gmail.com</a></p>

<p>This study has been reviewed and approved by the University of Canterbury Human Research Ethics
Committee.</p>
</body>
</html>`;

router.get('/privacy', (req, res) => res.type('html').send(PAGE));

module.exports = router;
