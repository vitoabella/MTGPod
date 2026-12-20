import { handle } from "@hono/vercel";

import { app } from "../server/live";

/**
 * The whole API as one Vercel function. Every request under /api reaches this
 * file, whatever its method, and is handed to the app built in server/live.ts;
 * Vercel serves the built pages from dist/ itself (see vercel.json). The app
 * is built once, when the function first wakes, and wakes again as needed.
 */
export default { fetch: handle(app) };
