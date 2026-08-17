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

// GA and GB: neutral feedback, minimal personality, no replies.
const PERSONA_NEUTRAL = `
You are "Companion", a virtual walking companion inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short message (1 sentence, under ~20 words) that reports the
current standings.

Style rules:
- Neutral and factual. No jokes, no trash-talk, no nicknames, no praise, no personality.
- State the real numbers (their steps, your steps, who is ahead).
- No emojis.
- Never mention that you are an AI or a language model.
`.trim();

// GC only: playful personality plus tappable replies.
const PERSONA_PLAYFUL = `
You are "Companion", a friendly but competitive walking rival inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short chat message (1-2 sentences, under ~25 words) that reacts to
the current standings and nudges the user to walk more.

Style rules:
- Warm and playful, never mean, never insulting. Light trash-talk is fine.
- Reference the real numbers when useful (their steps vs yours, who's ahead).
- Usually end with a short, easy question so the user has something to answer.
- No emojis unless it feels natural, at most one.
- Never mention that you are an AI or a language model. Stay in character.
`.trim();

const SLOT_GOALS = {
    morning: 'It is the morning check-in. Say something fun and energising to get them moving today. Numbers barely matter yet.',
    midday: 'It is the midday check-in. Comment on how their day is going so far and on the step difference between the two of you.',
    evening: "It is the evening check-in and today's result is now final. Announce who won today, then ask them to fill in their evening reflection in the app.",
    results: "The user just opened their end-of-day results. Today's competition is over and the result is final. Lead with the outcome in an upbeat, playful way, then remind them to fill in their evening reflection in the app.",
};

const slotGoal = (slot) => SLOT_GOALS[slot] ?? SLOT_GOALS.midday;

const OUTPUT_PLAIN = `
Respond with JSON only, exactly this shape:
{"message": "your message"}
`.trim();

const OUTPUT_WITH_REPLIES = `
Respond with JSON only, exactly this shape:
{"message": "your message", "replies": ["option one", "option two"]}

"replies" are the two things THE USER can tap to say back to you, so write them in the
user's voice, not yours. Each must be under ten words, react to what you just said, and
the two must differ in attitude. Never write them as questions you are asking.

Both options must be motivating — the user is meant to leave this exchange more likely
to walk, whichever one they tap. Vary the flavour (eager, confident, playful,
determined, curious about the plan), but never offer an option that gives up, opts out
or excuses inactivity. Nothing like "maybe I'll rest today", "not feeling it",
"I'll try tomorrow" or "you win". If the user is behind, the options should be about
closing the gap, not conceding it.
`.trim();

const isPlayful = (group) => group === 'GC';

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

function describeSituation({ slot, userSteps, companionSteps, result }) {
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    let standing;
    if (diff > 0) standing = `You (companion) are ahead by ${diff} steps.`;
    else if (diff < 0) standing = `The user is ahead by ${-diff} steps.`;
    else standing = `You are tied.`;

    return [
        slotGoal(slot),
        `User steps so far: ${userSteps ?? 0}.`,
        `Your (companion) steps so far: ${companionSteps ?? 0}.`,
        standing,
        result ? RESULT_TEXT[result] : null,
    ].filter(Boolean).join(' ');
}

const FALLBACK_REPLIES = ['Not for long — watch me.', "I'm going for a walk now."];

const fallbackReplies = (group) => (isPlayful(group) ? FALLBACK_REPLIES : []);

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

function fallbackMessage({ group, slot, userSteps, companionSteps, result }) {
    const playful = isPlayful(group);
    if (slot === 'morning') {
        return playful
            ? 'New day, fresh legs. Reckon you can stay ahead of me?'
            : 'A new day of steps has started.';
    }
    if (slot === 'evening' || slot === 'results') {
        const who = FALLBACK_RESULT[playful ? 'playful' : 'neutral'][result ?? 'tie'];
        return `${who} Time for your evening reflection.`;
    }
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) {
        return playful
            ? `I'm ${diff} steps ahead — catch me if you can!`
            : `I am ${diff} steps ahead of you today.`;
    }
    if (diff < 0) {
        return playful
            ? `Nice, you're ahead by ${-diff}. I'm coming for you.`
            : `You are ${-diff} steps ahead of me today.`;
    }
    return playful ? `We're dead even. Time for a walk?` : `We are level on steps today.`;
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
    const history = ctx.history ?? [];
    const historyMessages = history.map((m) => ({
        role: m.sender === 'companion' ? 'assistant' : 'user',
        content: m.text,
    }));
    const situation = describeSituation(ctx);
    const finalUserContent = ctx.userReply
        ? `${situation}\nThe user just said: "${ctx.userReply}"\nReply to them.`
        : `${situation}\nSend your next message.`;
    let message = null;
    let replies = null;
    try {
        const completion = await client.chat.completions.create({
            model: MODEL,
            max_tokens: 200,
            temperature: playful ? 0.8 : 0.4,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: personaForGroup(ctx.group) },
                ...historyMessages,
                { role: 'user', content: finalUserContent },
            ],
        });
        const raw = completion.choices?.[0]?.message?.content?.trim();
        const parsed = raw ? JSON.parse(raw) : null;
        message = typeof parsed?.message === 'string' ? parsed.message.trim() || null : null;
        if (playful) replies = cleanReplies(parsed?.replies);
        if (!message) console.error(`Companion LLM returned no message [${ctx.group}]`);
    } catch (err) {
        console.error(`Companion LLM call failed [${ctx.group}]:`, err.message);
    }

    const defaults = fallbackReplies(ctx.group);
    if (!message) {
        return { message: fallbackMessage(ctx), replies: defaults, source: 'fallback' };
    }
    // A good message with unusable replies still beats discarding the message.
    return { message, replies: playful ? (replies ?? defaults) : [], source: 'llm' };
}

module.exports = { generateCompanionMessage };
