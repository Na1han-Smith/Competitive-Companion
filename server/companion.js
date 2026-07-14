// companion.js
// The "companion engine": turns the current situation (steps, time, history)
// into a short in-character message, using an LLM via OpenRouter.
//
// OpenRouter is OpenAI-API-compatible, so we use the official `openai` SDK
// but point it at OpenRouter's base URL with your OpenRouter key.

const OpenAI = require("openai");

const client = new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    baseURL: "https://openrouter.ai/api/v1",
});

const MODEL = process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";

// The companion's fixed personality. This is what keeps every message feeling
// like the same character. Tweak this to change the companion's whole vibe.
const SYSTEM_PROMPT = `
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

// Build a plain-language description of the situation for the model.
function describeSituation({ timeOfDay, userSteps, companionSteps }) {
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    let standing;
    if (diff > 0) standing = `You (companion) are ahead by ${diff} steps.`;
    else if (diff < 0) standing = `The user is ahead by ${-diff} steps.`;
    else standing = `You are tied.`;

    return [
        `Time of day: ${timeOfDay ?? "unknown"}.`,
        `User steps so far: ${userSteps ?? 0}.`,
        `Your (companion) steps so far: ${companionSteps ?? 0}.`,
        standing,
    ].join(" ");
}

// A safe canned line if the LLM call fails, so the app never breaks mid-study.
function fallbackMessage({ userSteps, companionSteps }) {
    const diff = (companionSteps ?? 0) - (userSteps ?? 0);
    if (diff > 0) return `I'm ${diff} steps ahead — catch me if you can!`;
    if (diff < 0) return `Nice, you're ahead by ${-diff}. I'm coming for you.`;
    return `We're dead even. Time for a walk?`;
}

/**
 * Generate a companion message.
 * @param {object} ctx
 * @param {string} ctx.group           study group (GA/GB/GC) — context only for now
 * @param {string} ctx.timeOfDay       "morning" | "midday" | "evening" | etc.
 * @param {number} ctx.userSteps
 * @param {number} ctx.companionSteps
 * @param {Array<{sender:string,text:string}>} [ctx.history]  recent chat, oldest→newest
 * @param {string} [ctx.userReply]     a message the user just sent, if any
 * @returns {Promise<{message:string, source:"llm"|"fallback"}>}
 */
async function generateCompanionMessage(ctx) {
    const history = ctx.history ?? [];

    // Turn stored history into the chat format the LLM expects.
    // Our "companion" = assistant; the human = user.
    const historyMessages = history.map((m) => ({
        role: m.sender === "companion" ? "assistant" : "user",
        content: m.text,
    }));

    // The final user turn: the situation, plus the user's reply if they sent one.
    const situation = describeSituation(ctx);
    const finalUserContent = ctx.userReply
        ? `${situation}\nThe user just said: "${ctx.userReply}"\nReply to them.`
        : `${situation}\nSend your next message.`;

    try {
        const completion = await client.chat.completions.create({
            model: MODEL,
            max_tokens: 80,
            temperature: 0.8,
            messages: [
                { role: "system", content: SYSTEM_PROMPT },
                ...historyMessages,
                { role: "user", content: finalUserContent },
            ],
        });

        const message = completion.choices?.[0]?.message?.content?.trim();
        if (!message) throw new Error("Empty completion");
        return { message, source: "llm" };
    } catch (err) {
        console.error("Companion LLM call failed:", err.message);
        return { message: fallbackMessage(ctx), source: "fallback" };
    }
}

module.exports = { generateCompanionMessage };
