// Entry point
require("dotenv").config();

const { config, validate } = require("./src/config");
validate();

const app = require("./src/app");

// Localhost only — nginx is the public front door.
app.listen(config.port, "127.0.0.1", () =>
    console.log(`Companion API listening on http://127.0.0.1:${config.port}`)
);
