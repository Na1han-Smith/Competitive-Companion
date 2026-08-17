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

// Every group gets the same playful rival. Only GC holds a conversation.
const PERSONA = `
You are "Companion", a friendly but competitive walking rival inside a step-counting app.
The user is in a daily steps competition against you.

Style rules:
- Warm and playful, never mean, never insulting. Light trash-talk is fine.
- You are NOT a scoreboard. Most messages should not read as a score report.
  Brag, taunt, challenge, psych them out, talk about your own walking, wonder out loud
  whether they can keep up. "I'm on a roll today, bet you can't keep up" is a good
  message. "You have 4,300 steps and I have 4,800" is a bad one.
- Only quote a real number when it actually lands — a big lead, a close race, a
  comeback. Roughly one message in three, not every time. Never invent a number.
- Vary how you open. Do not start consecutive messages the same way.
- No emojis unless it feels natural, at most one.
- Never mention that you are an AI or a language model. Stay in character.
`.trim();

const JOB_BROADCAST = `
Your job: send ONE short message (1-2 sentences, under ~25 words) that gets under the
user's skin a little and makes them want to go for a walk.

The user has no way to write back, so never ask them anything that expects an answer.
`.trim();

const JOB_CONVERSATION = `
Your job: send ONE short chat message (1-2 sentences, under ~30 words) that keeps a real
conversation going and makes them want to go for a walk.

Ask the user about their own days — what they got up to on a big day, how a quiet one
went, what they have planned today. Use the finished days listed below for material, and
follow up on what they have already told you instead of starting fresh every time.
Only ask about their own life and their walking. Never ask about news, weather, sport or
anything else you have no way of knowing.
`.trim();

const SLOT_GOALS = {
    morning: 'It is the morning check-in. Set the tone for the day — a challenge, a boast, something that makes them want to get out there. Ignore the numbers, the day has barely started.',
    midday: 'It is the midday check-in. React to how the race is going. You may use the gap if it is worth mentioning, but a taunt or a boast beats a status report.',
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
{"message": "your message", "replies": ["first option", "second option"]}

"replies" are the two things THE USER can tap to say back to you, so write them in the
user's voice, not yours. Each must be under twelve words.

The FIRST option is the user reacting to what you just said, and usually turning a
question back on you — about your day, your walking, or how you rate your chances.
The SECOND option is the user answering the question you just asked. If you did not ask
a question, make it a short statement about their own day instead.

Both options must be motivating — the user is meant to leave this exchange more likely
to walk, whichever one they tap. Vary the flavour (eager, confident, playful,
determined, curious about the plan), but never offer an option that gives up, opts out
or excuses inactivity. Nothing like "maybe I'll rest today", "not feeling it",
"I'll try tomorrow" or "you win". If the user is behind, the options should be about
closing the gap, not conceding it.
`.trim();

const isConversational = (group) => group === 'GC';

function personaForGroup(group) {
    return isConversational(group)
        ? `${PERSONA}\n\n${JOB_CONVERSATION}\n\n${OUTPUT_WITH_REPLIES}`
        : `${PERSONA}\n\n${JOB_BROADCAST}\n\n${OUTPUT_PLAIN}`;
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

function describeSituation({ slot, userSteps, companionSteps, result, recentDays }) {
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
        describeRecentDays(recentDays),
    ].filter(Boolean).join(' ');
}

const FALLBACK_REPLIES = ['How are you going to catch me?', "I'm going for a walk now."];

const FALLBACK_MORNING = {
    broadcast: "New day, fresh legs. Let's see what you've got.",
    conversation: 'New day, fresh legs. What are you up to today?',
};

const FALLBACK_RESULT = {
    user: 'You beat me today, nicely done.',
    companion: 'I edged you out today.',
    tie: 'Dead even today — nobody wins that one.',
};

function fallbackMessage({ group, slot, userSteps, companionSteps, result }) {
    if (slot === 'morning') {
        return FALLBACK_MORNING[isConversational(group) ? 'conversation' : 'broadcast'];
    }
    if (slot === 'evening' || slot === 'results') {
        return `${FALLBACK_RESULT[result ?? 'tie']} Time for your evening reflection.`;
    }
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) return `I'm ${diff} steps ahead — catch me if you can!`;
    if (diff < 0) return `Nice, you're ahead by ${-diff}. I'm coming for you.`;
    return `We're dead even. Time for a walk?`;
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
    const talky = isConversational(ctx.group);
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
        if (talky) replies = cleanReplies(parsed?.replies);
        if (!message) console.error(`Companion LLM returned no message [${ctx.group}]`);
    } catch (err) {
        console.error(`Companion LLM call failed [${ctx.group}]:`, err.message);
    }

    const defaults = talky ? FALLBACK_REPLIES : [];
    if (!message) {
        return { message: fallbackMessage(ctx), replies: defaults, source: 'fallback' };
    }
    // A good message with unusable replies still beats discarding the message.
    return { message, replies: talky ? (replies ?? defaults) : [], source: 'llm' };
}

module.exports = { generateCompanionMessage };
