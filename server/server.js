// Load environment variables from a local .env file (API keys, etc.)
require("dotenv").config();
const express = require("express");
const { generateCompanionMessage } = require("./companion");
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());

// --- Routes -------------------------------------------------------------
app.get("/", (req, res) => res.send("Companion API is alive! test"));
app.get("/health", (req, res) =>
    res.json({ status: "ok", time: new Date().toISOString() })
);

// Ask the companion for a message given the current situation.
// Body: { group, timeOfDay, userSteps, companionSteps, history?, userReply? }
app.post("/companion/message", async (req, res) => {
    const { group, timeOfDay, userSteps, companionSteps, history, userReply } =
        req.body ?? {};

    const result = await generateCompanionMessage({
        group,
        timeOfDay,
        userSteps,
        companionSteps,
        history,
        userReply,
    });

    res.json(result); // { message, source: "llm" | "fallback" }
});

// --- Start --------------------------------------------------------------
// Bind to localhost only — nginx is the public front door, the app is not
// reachable directly from the internet.
app.listen(PORT, "127.0.0.1", () =>
    console.log(`Companion API listening on http://127.0.0.1:${PORT}`)
);
