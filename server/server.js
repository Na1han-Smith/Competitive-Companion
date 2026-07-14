const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON request bodies (the app will POST step data / chat context soon).
app.use(express.json());

// --- Routes -------------------------------------------------------------

// Simple human-visible check.
app.get("/", (req, res) => res.send("Companion API is alive! TEST 2"));

// Machine-readable health check (used to confirm the service is up).
app.get("/health", (req, res) =>
    res.json({ status: "ok", time: new Date().toISOString() })
);

// --- Start --------------------------------------------------------------
// Bind to localhost only — nginx is the public front door, the app is not
// reachable directly from the internet.
app.listen(PORT, "127.0.0.1", () =>
    console.log(`Companion API listening on http://127.0.0.1:${PORT}`)
);
