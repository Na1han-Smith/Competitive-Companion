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

function personaForGroup(group) {
    return group === 'GC' ? PERSONA_C : PERSONA_A;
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
    },
    C: {
        ahead: (d) => `I'm ${d} steps ahead at the moment — a short walk would close that.`,
        behind: (d) => `You're ahead by ${d} today. That's really good going.`,
        tied: () => `We're neck and neck. Nice work so far today.`,
    },
};

function fallbackMessage({ group, userSteps, companionSteps }) {
    const set = group === 'GC' ? FALLBACKS.C : FALLBACKS.A;
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) return set.ahead(diff);
    if (diff < 0) return set.behind(-diff);
    return set.tied();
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
    try {
        const completion = await client.chat.completions.create({
            model: MODEL,
            max_tokens: 120,
            temperature: 0.8,
            messages: [
                { role: 'system', content: personaForGroup(ctx.group) },
                ...historyMessages,
                { role: 'user', content: finalUserContent },
            ],
        });
        message = completion.choices?.[0]?.message?.content?.trim() || null;
        if (!message) console.error(`Companion LLM returned nothing [${ctx.group}]`);
    } catch (err) {
        console.error(`Companion LLM call failed [${ctx.group}]:`, err.message);
    }

    if (!message) return { message: fallbackMessage(ctx), source: 'fallback' };
    return { message, source: 'llm' };
}

module.exports = { generateCompanionMessage };
