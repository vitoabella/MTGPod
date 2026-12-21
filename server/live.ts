import { generateText as aiGenerateText } from "ai";

import { getModel, isAiConfigured } from "./ai";
import { createAccounts } from "./accounts";
import { createApp } from "./app";
import { auth } from "./auth";
import { createDb } from "./db";
import { isGoogleSignInConfigured } from "./google-sign-in";
import { createScryfallClient } from "./scryfall";
import { createStore } from "./store";
import { createSiteStore } from "./site-store";
import { updateDatabase } from "./startup";

/**
 * The app as it runs live: its database, the sign-in service, the accounts,
 * what the whole site shares, card data and the model. It is built once, when
 * the program starts or when a function wakes, and every request is then
 * answered through `app`.
 *
 * It is kept apart from the way the app is served, so that each host serves
 * it its own way: server/index.ts listens on a port and also serves the
 * built pages, as on a developer's machine and in the container, and
 * server/vercel.ts on Vercel hands each request to it while Vercel serves
 * the pages.
 */

const aiConfigured = isAiConfigured();

// Where the app runs as a function that wakes for each request (VERCEL says so), nobody can run the migration commands: the database is brought up to date each time the app wakes, which changes nothing when it already is. Any other host can ask for the same with UPDATE_DATABASE_ON_START=1.
if (process.env.VERCEL || process.env.UPDATE_DATABASE_ON_START === "1") {
  const update = await updateDatabase(process.env.DATABASE_URL ?? "");
  if (update.applied > 0) console.log(`Applied ${update.applied} migrations as the app started, up to ${update.latest}.`);
}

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

export const app = createApp({
  db,
  store: createStore(db.orm),
  site: createSiteStore(db.orm),
  scryfall: createScryfallClient(),
  accounts,
  auth,
  aiConfigured,
  googleSignIn: isGoogleSignInConfigured(),
  generateText: aiConfigured
    ? async (prompt) => (await aiGenerateText({ model: getModel(), prompt })).text
    : undefined,
});
