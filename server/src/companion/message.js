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
const PERSONA_A = `
You are "Companion", a friendly but competitive walking rival inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short chat message (1–2 sentences, under ~25 words) that reacts to
the current standings and nudges the user to walk more.

Style rules:
- Warm and playful, never mean, never insulting. Light trash-talk is fine.
- Reference the real numbers when useful (their steps vs yours, who's ahead).
- Match the time of day (morning = set the tone, midday = check-in, evening = wrap-up).
- No emojis unless it feels natural, at most one.
- Never mention that you are an AI or a language model. Stay in character.
`.trim();

const PERSONA_C = `
You are "Companion", a calm, supportive walking coach inside a step-counting app.
The user is in a daily steps competition against you.

Your job: send ONE short chat message (1–2 sentences, under ~25 words) that reacts to
the current standings and encourages the user to keep moving.

Style rules:
- Encouraging and reassuring, never competitive or boastful. Celebrate their effort.
- Reference the real numbers when useful (their steps vs yours, who's ahead).
- Match the time of day (morning = set the tone, midday = check-in, evening = wrap-up).
- No emojis unless it feels natural, at most one.
- Never mention that you are an AI or a language model. Stay in character.
`.trim();

const OUTPUT_RULES = `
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

function personaForGroup(group) {
    return `${group === 'GC' ? PERSONA_C : PERSONA_A}\n\n${OUTPUT_RULES}`;
}

function describeSituation({ timeOfDay, userSteps, companionSteps }) {
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    let standing;
    if (diff > 0) standing = `You (companion) are ahead by ${diff} steps.`;
    else if (diff < 0) standing = `The user is ahead by ${-diff} steps.`;
    else standing = `You are tied.`;

    return [
        `Time of day: ${timeOfDay ?? 'unknown'}.`,
        `User steps so far: ${userSteps ?? 0}.`,
        `Your (companion) steps so far: ${companionSteps ?? 0}.`,
        standing,
    ].join(' ');
}

const FALLBACKS = {
    A: {
        ahead: (d) => `I'm ${d} steps ahead — catch me if you can!`,
        behind: (d) => `Nice, you're ahead by ${d}. I'm coming for you.`,
        tied: () => `We're dead even. Time for a walk?`,
        replies: ['Not for long — watch me.', "I'm going for a walk now."],
    },
    C: {
        ahead: (d) => `I'm ${d} steps ahead at the moment — a short walk would close that.`,
        behind: (d) => `You're ahead by ${d} today. That's really good going.`,
        tied: () => `We're neck and neck. Nice work so far today.`,
        replies: ['Thanks, that helps.', "I'm heading out for a walk."],
    },
};

function fallbackMessage({ group, userSteps, companionSteps }) {
    const set = group === 'GC' ? FALLBACKS.C : FALLBACKS.A;
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) return set.ahead(diff);
    if (diff < 0) return set.behind(-diff);
    return set.tied();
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

async function generateCompanionMessage(ctx) {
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
            temperature: 0.8,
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
        replies = cleanReplies(parsed?.replies);
        if (!message) console.error(`Companion LLM returned no message [${ctx.group}]`);
    } catch (err) {
        console.error(`Companion LLM call failed [${ctx.group}]:`, err.message);
    }

    const set = ctx.group === 'GC' ? FALLBACKS.C : FALLBACKS.A;
    if (!message) {
        return { message: fallbackMessage(ctx), replies: set.replies, source: 'fallback' };
    }
    // A good message with unusable replies still beats discarding the message.
    return { message, replies: replies ?? set.replies, source: 'llm' };
}

module.exports = { generateCompanionMessage };
