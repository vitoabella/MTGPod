import { existsSync } from "node:fs";
import { generateText as aiGenerateText } from "ai";

import { getModel, isAiConfigured } from "./ai";
import { createApp } from "./app";
import { auth } from "./auth";
import { createDb } from "./db";
import { mountStatic } from "./static";

const aiConfigured = isAiConfigured();

const app = createApp({
  db: createDb(),
  auth,
  aiConfigured,
  generateText: aiConfigured
    ? async (prompt) => (await aiGenerateText({ model: getModel(), prompt })).text
    : undefined,
});

// In the container the same process serves the built client.
if (existsSync("dist/index.html")) {
  mountStatic(app);
}

const port = Number(process.env.PORT ?? 3000);
console.log(`API listening on http://localhost:${port}`);

export default { port, fetch: app.fetch };
