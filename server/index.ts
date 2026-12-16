import { existsSync } from "node:fs";
import { generateText as aiGenerateText } from "ai";

import { getModel, isAiConfigured } from "./ai";
import { createAccounts } from "./accounts";
import { createApp } from "./app";
import { auth } from "./auth";
import { createDb } from "./db";
import { createScryfallClient } from "./scryfall";
import { createStore } from "./store";
import { mountStatic } from "./static";

const aiConfigured = isAiConfigured();

const db = createDb();
if (!db.orm) throw new Error("The database handle is missing its Drizzle connection.");

// Better Auth owns sessions; the accounts service only reads them and its user table.
const accounts = createAccounts(async (headers) => {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name };
}, db.orm);

const app = createApp({
  db,
  store: createStore(db.orm),
  scryfall: createScryfallClient(),
  accounts,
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
