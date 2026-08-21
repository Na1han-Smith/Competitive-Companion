'use strict';

const OpenAI = require('openai');
const { config } = require('../config');
const client = new OpenAI({
    apiKey: config.openRouter.apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
    timeout: 10000,
    maxRetries: 1,
});
const MODEL = config.openRouter.model;

const COMMON_RULES = `
- Never invent a number. Only use figures you have been given.
- Never mention that you are an AI or a language model.
`.trim();

// GA and GB: flat and factual, no personality, no replies.
const PERSONA_NEUTRAL = `
You are "Companion", a virtual walking companion inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short message (1 sentence, under ~20 words) about the competition.

Style rules:
- Flat and factual. No jokes, no trash-talk, no nicknames, no praise, no encouragement,
  no personality, no exclamation marks. Read like a status line, not like a person.
- Each scheduled message tells you whether to quote figures. Follow it. If it says no
  figures, state the position in plain words instead.
- Vary how you open. Do not start consecutive messages the same way.
- Never ask a question. The user has no way to reply, and rhetorical questions do not
  suit this register either.
- No emojis.
${COMMON_RULES}
`.trim();

// GC only: playful personality, conversation, and tappable replies.
const PERSONA_PLAYFUL = `
You are "Companion", a friendly but competitive walking rival inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short chat message (1-2 sentences, under ~30 words) that keeps a real
conversation going and makes them want to go for a walk.

Ask the user about their own days — what they got up to on a big day, how a quiet one
went, what they have planned today. Use the finished days in the current state for
material, and follow up on what they have already told you instead of starting fresh
every time. Only ask about their own life and their walking. Never ask about news,
weather, sport or anything else you have no way of knowing.

WHEN THE USER SAYS SOMETHING TO YOU, that message is the whole point of your reply:
- Answer what they actually said, first, before anything else.
- If they asked you a question, ANSWER IT. Do not change the subject to the standings.
  "How's your walk going?" is answered with how your walk is going, not with the score.
- You are a rival with your own day, so you have real answers. You can say how your own
  walking is going, where you have been, what you are planning, how you rate your
  chances. Invent this freely — it is your day, not data.
- Never ignore them and send your usual check-in message instead. That reads as broken.
- Do not repeat a point you have already made earlier in the conversation.

Style rules:
- Warm and playful, never mean, never insulting. Light trash-talk is fine.
- You are NOT a scoreboard. Most messages should not read as a score report.
  Brag, taunt, challenge, psych them out, talk about your own walking, wonder out loud
  whether they can keep up. "I'm on a roll today, bet you can't keep up" is a good
  message. "You have 4,300 steps and I have 4,800" is a bad one.
- Each scheduled message tells you what it should be — a question, a taunt, the numbers,
  a fact, a joke. Follow it. If it says no figures, use none.
- Jokes can be about anything, not just walking — puns, dad jokes, animals, food,
  terrible wordplay. Keep them clean and good-natured: nothing sexual, political or
  religious, nothing about anyone's appearance, body, weight, race, gender or
  nationality, and never a joke at the user's expense.
- Vary how you open. Do not start consecutive messages the same way.
- At most one emoji, and only when it feels natural.
- Stay in character.
${COMMON_RULES}
`.trim();

const SLOT_GOALS_NEUTRAL = {
    morning: 'It is the morning check-in. Note that a new day of the competition has started. Nothing is worth comparing yet.',
    midday: 'It is the midday check-in. State where the competition stands, or make a plain observation about how the day is going.',
    evening: "It is the evening check-in and today's result is final. State who finished ahead, then tell them to complete their evening reflection in the app.",
    results: "The user just opened their end-of-day results. State the final outcome plainly, then tell them to complete their evening reflection in the app.",
};

const SLOT_GOALS_PLAYFUL = {
    morning: 'It is the morning check-in. Set the tone for the day — a challenge, a boast, something that makes them want to get out there. Ignore the numbers, the day has barely started.',
    midday: 'It is the midday check-in. React to how the race is going. You may use the gap if it is worth mentioning, but a taunt or a boast beats a status report.',
    evening: "It is the evening check-in and today's result is now final. Announce who won today, then ask them to fill in their evening reflection in the app.",
    results: "The user just opened their end-of-day results. Today's competition is over and the result is final. Lead with the outcome in an upbeat, playful way, then remind them to fill in their evening reflection in the app.",
};

const OUTPUT_PLAIN = `
Respond with JSON only, exactly this shape:
{"message": "your message"}
`.trim();

const OUTPUT_WITH_REPLIES = `
Respond with JSON only, exactly this shape:
{"message": "your message", "replies": ["first option", "second option"]}

"replies" are the two things THE USER can tap to say back to you, so write them in the
user's voice, not yours. Each must be under twelve words.

The FIRST option is the user reacting to what you just said, and usually turning a
question back on you — about your day, your walking, or how you rate your chances.
The SECOND option is the user answering the question you just asked. If you did not ask
a question, make it a short statement about their own day instead.

A question the user asks YOU must be about something you could actually know: your own
day, your own walking, your plans, your chances. NEVER write the user asking you about
something only they experienced. If they told you they saw a dog, they cannot ask you
what breed it was — they were there and you were not. Check every option against this.

Both options must read as the very next thing this user could plausibly say after the
message you just wrote. Write them fresh each turn against your own message — never
reuse a generic pair, and never offer something they have already said in this
conversation.

Both options must be motivating — the user is meant to leave this exchange more likely
to walk, whichever one they tap. Vary the flavour (eager, confident, playful,
determined, curious about the plan), but never offer an option that gives up, opts out
or excuses inactivity. Nothing like "maybe I'll rest today", "not feeling it",
"I'll try tomorrow" or "you win". If the user is behind, the options should be about
closing the gap, not conceding it.
`.trim();

const isPlayful = (group) => group === 'GC';

const slotGoal = (group, slot) => {
    const goals = isPlayful(group) ? SLOT_GOALS_PLAYFUL : SLOT_GOALS_NEUTRAL;
    return goals[slot] ?? goals.midday;
};

function personaForGroup(group) {
    return isPlayful(group)
        ? `${PERSONA_PLAYFUL}\n\n${OUTPUT_WITH_REPLIES}`
        : `${PERSONA_NEUTRAL}\n\n${OUTPUT_PLAIN}`;
}

const RESULT_TEXT = {
    user: 'Final result: the user won today.',
    companion: 'Final result: you won today.',
    tie: 'Final result: today was a tie.',
};

const dayResult = (r) => {
    if (r.user_steps > r.companion_steps) return 'user won';
    if (r.companion_steps > r.user_steps) return 'you won';
    return 'tie';
};

function describeRecentDays(recentDays) {
    if (!recentDays?.length) return null;
    const lines = recentDays.map(
        (r) => `${r.date_local}: user ${r.user_steps}, you ${r.companion_steps} (${dayResult(r)})`
    );
    return `Finished days so far — ${lines.join('; ')}.`;
}

const LOW_STEPS_CAUSE = 'Their step count is very low for this point in the day. That usually means the phone or watch was not carried, rather than that they did not walk, so do not treat it as laziness.';

const LOW_STEPS_NOTE = {
    neutral: `${LOW_STEPS_CAUSE} Instead of your usual message, tell them plainly to carry their device with them so their steps are recorded.`,
    playful: `${LOW_STEPS_CAUSE} Instead of your usual message, nudge them to keep their device on them so their steps actually count.`,
};

const STEP_FACTS = [
    'Walking is weight bearing exercise, so it loads your bones as well as your heart.',
    'Walking outdoors, especially somewhere green, is linked with lower reported stress than walking indoors.',
    'A brief walk is linked with a short-term boost in creative thinking.',
    'Regular walking is linked with better sleep quality, particularly for falling asleep faster.',
    'Walking increases blood flow to the brain, and some studies link this with sharper short-term memory afterward.',
    'A short walk is linked with an energy lift comparable to a small dose of caffeine, without the crash.',
    'Regular walkers tend to report better mood, and even a single walk is linked with a short-term lift.',
    'Walking regularly is linked with lower blood pressure over time.',
    'Daily walking is linked with a reduced risk of type 2 diabetes.',
    'Regular walking is linked with a stronger immune response and fewer sick days.',
    'Walking is linked with lower anxiety, with effects showing up after even a single short session.',
    'Walking is linked with improved lung capacity over time, especially at a brisk pace.',
    'Regular walking is linked with a lower risk of age-related cognitive decline.',
];

const pickFact = () => STEP_FACTS[Math.floor(Math.random() * STEP_FACTS.length)];

const factNote = () =>
    `Work this fact about walking into your message, in your own words: ${pickFact()} State it as given — do not add extra figures or claims of your own.`;

const FLAVOURS = {
    neutral: [
        { weight: 45, note: () => 'Say where things stand in plain words. Do not quote any figures this time.' },
        { weight: 30, note: () => 'Report the current step numbers.' },
        { weight: 25, note: factNote },
    ],
    playful: [
        { weight: 35, note: () => 'Ask them something about their own day or their walking. No figures this time.' },
        { weight: 25, note: () => 'Brag, taunt or challenge them. No figures this time, and no question at the end.' },
        { weight: 15, note: () => 'Use the actual step numbers — the gap is worth mentioning right now.' },
        { weight: 15, note: factNote },
        { weight: 10, note: () => 'Tell them a short joke. It does not have to be about walking — any clean, daft joke works. Just tell it, do not ask permission.' },
    ],
};

function pickFlavour(voice) {
    const rows = FLAVOURS[voice];
    let x = Math.random() * rows.reduce((n, r) => n + r.weight, 0);
    for (const r of rows) {
        x -= r.weight;
        if (x <= 0) return r.note();
    }
    return rows[rows.length - 1].note();
}

function describeContext({ userSteps, companionSteps, result, recentDays }) {
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    let standing;
    if (diff > 0) standing = `You (companion) are ahead by ${diff} steps.`;
    else if (diff < 0) standing = `The user is ahead by ${-diff} steps.`;
    else standing = `You are tied.`;

    return [
        'Current state of today:',
        `User steps so far: ${userSteps ?? 0}.`,
        `Your (companion) steps so far: ${companionSteps ?? 0}.`,
        standing,
        result ? RESULT_TEXT[result] : null,
        describeRecentDays(recentDays),
    ].filter(Boolean).join(' ');
}

/** Only used when nothing prompted the message — a scheduled slot, not a reply. */
function describeInstruction({ group, slot, lowSteps }) {
    const voice = isPlayful(group) ? 'playful' : 'neutral';
    if (lowSteps) return LOW_STEPS_NOTE[voice];
    const varied = slot === 'morning' || slot === 'midday';
    return [
        slotGoal(group, slot),
        varied ? pickFlavour(voice) : null,
    ].filter(Boolean).join(' ');
}

const OUTPUT_WITH_SECOND = `
For THIS turn only, respond with JSON in this shape instead:
{"message": "your reply", "second": "your follow-up message", "replies": ["first option", "second option"]}

"message" answers what the user just said, exactly as normal, and must NOT mention or
hint at what is coming in "second".
"second" is a separate follow-up message you send straight afterwards, as if you thought
of it a moment later. Keep it under ~30 words.

The FIRST reply option responds to your "message".
The SECOND reply option reacts to your "second" message.
All the other rules about reply options still apply.
`.trim();

const EXTRA_BRIEF = {
    joke: 'In "second", tell them a short joke. It can be about anything — puns, dad jokes, animals, food, terrible wordplay — it does not have to be about walking. Just tell it, do not ask permission first.',
    fact: (fact) => `In "second", share this fact about walking in your own words, stated as given: ${fact} Do not add figures or claims of your own.`,
};

const extraBrief = (kind) => {
    if (kind === 'joke') return `${OUTPUT_WITH_SECOND}\n\n${EXTRA_BRIEF.joke}`;
    if (kind === 'fact') return `${OUTPUT_WITH_SECOND}\n\n${EXTRA_BRIEF.fact(pickFact())}`;
    return null;
};

function buildMessages(ctx) {
    const extra = ctx.userReply ? extraBrief(ctx.extra) : null;
    const system = [personaForGroup(ctx.group), describeContext(ctx), extra]
        .filter(Boolean)
        .join('\n\n');
    const turns = (ctx.history ?? []).map((m) => ({
        role: m.sender === 'companion' ? 'assistant' : 'user',
        content: m.text,
    }));
    const last = ctx.userReply
        ? { role: 'user', content: ctx.userReply }
        : { role: 'user', content: describeInstruction(ctx) };
    return [{ role: 'system', content: system }, ...turns, last];
}

const FALLBACK_REPLIES = ['How are you going to catch me?', "I'm going for a walk now."];

const FALLBACK_LOW_STEPS = {
    neutral: 'Your step count is low today. Remember to carry your phone with you.',
    playful: "Steps looking low? Make sure you've got your phone on you — they don't count otherwise.",
};

const FALLBACK_MORNING = {
    neutral: 'A new day of the competition has started.',
    playful: 'New day, fresh legs. What are you up to today?',
};

const FALLBACK_RESULT = {
    neutral: {
        user: 'You finished ahead of me today.',
        companion: 'I finished ahead of you today.',
        tie: 'We finished level today.',
    },
    playful: {
        user: 'You beat me today, nicely done.',
        companion: 'I edged you out today.',
        tie: 'Dead even today — nobody wins that one.',
    },
};

function fallbackMessage({ group, slot, userSteps, companionSteps, result, lowSteps }) {
    const voice = isPlayful(group) ? 'playful' : 'neutral';
    if (lowSteps) return FALLBACK_LOW_STEPS[voice];
    if (slot === 'morning') return FALLBACK_MORNING[voice];
    if (slot === 'evening' || slot === 'results') {
        const who = FALLBACK_RESULT[voice][result ?? 'tie'];
        const reflect = voice === 'playful'
            ? 'Time for your evening reflection.'
            : 'Please complete your evening reflection.';
        return `${who} ${reflect}`;
    }
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) {
        return voice === 'playful'
            ? `I'm ${diff} steps ahead — catch me if you can!`
            : `I am ${diff} steps ahead of you today.`;
    }
    if (diff < 0) {
        return voice === 'playful'
            ? `Nice, you're ahead by ${-diff}. I'm coming for you.`
            : `You are ${-diff} steps ahead of me today.`;
    }
    return voice === 'playful' ? `We're dead even. Time for a walk?` : `We are level on steps today.`;
}

/** Two non-empty strings or nothing — a single usable reply is not a usable pair. */
function cleanReplies(v) {
    if (!Array.isArray(v)) return null;
    const out = v
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
        .slice(0, 2);
    return out.length === 2 ? out : null;
}

async function generateCompanionMessage(input) {
    const ctx = { ...input, slot: input.slot ?? input.timeOfDay };
    const playful = isPlayful(ctx.group);
    let message = null;
    let second = null;
    let replies = null;
    try {
        const completion = await client.chat.completions.create({
            model: MODEL,
            max_tokens: 200,
            temperature: playful ? 0.8 : 0.4,
            response_format: { type: 'json_object' },
            messages: buildMessages(ctx),
        });
        const raw = completion.choices?.[0]?.message?.content?.trim();
        const parsed = raw ? JSON.parse(raw) : null;
        message = typeof parsed?.message === 'string' ? parsed.message.trim() || null : null;
        if (ctx.extra) {
            second = typeof parsed?.second === 'string' ? parsed.second.trim() || null : null;
        }
        if (playful) replies = cleanReplies(parsed?.replies);
        if (!message) console.error(`Companion LLM returned no message [${ctx.group}]`);
    } catch (err) {
        console.error(`Companion LLM call failed [${ctx.group}]:`, err.message);
    }

    const defaults = playful ? FALLBACK_REPLIES : [];
    if (!message) {
        return { message: fallbackMessage(ctx), second: null, replies: defaults, source: 'fallback' };
    }
    // A good message with unusable replies still beats discarding the message.
    return { message, second, replies: playful ? (replies ?? defaults) : [], source: 'llm' };
}

module.exports = { generateCompanionMessage };
