import { existsSync } from "node:fs";
import { generateText as aiGenerateText } from "ai";

import { getModel, isAiConfigured } from "./ai";
import { createAccounts } from "./accounts";
import { createApp } from "./app";
import { auth } from "./auth";
import { createDb } from "./db";
import { createScryfallClient } from "./scryfall";
import { createStore } from "./store";
import { createSiteStore } from "./site-store";
import { mountStatic } from "./static";

const aiConfigured = isAiConfigured();

const db = createDb();
if (!db.orm) throw new Error("The database handle is missing its Drizzle connection.");

// Better Auth owns sessions and display names; the accounts service reads them
// and keeps the hashtag name on the app's own table.
const accounts = createAccounts(
  async (headers) => {
    const session = await auth.api.getSession({ headers });
    if (!session?.user) return null;
    return { id: session.user.id, email: session.user.email, name: session.user.name };
  },
  db.orm,
  async (_userId, displayName, headers) => {
    // The display name is changed through the sign-in service's own API. Its
    // refreshed session cookie is handed back so the browser keeps it.
    const result = await auth.api.updateUser({
      body: { name: displayName },
      headers,
      returnHeaders: true,
    });
    return result.headers;
  },
);

// Old accounts kept their handle in the sign-in service's username column. Carry
// each one over once, as the second half of an ID with the display name they
// already have. Running it again changes nothing.
const carried = await accounts.carryOverOldHandles();
if (carried > 0) console.log(`Carried ${carried} old IGNs into account IDs.`);

const app = createApp({
  db,
  store: createStore(db.orm),
  site: createSiteStore(db.orm),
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
