import { handle } from "@hono/vercel";

import { app } from "./live";

/**
 * The whole API as one Vercel function. Every request under /api reaches the
 * function built from this file, whatever its method, and is handed to the app
 * built in server/live.ts; Vercel serves the built pages from dist/ itself
 * (see vercel.json). The app is built once, when the function first wakes, and
 * wakes again as needed.
 *
 * Vercel does not get this file as it is. `bun run build:function`
 * (server/build-vercel-function.ts) combines it and every project file it
 * imports into .vercel-function/function.js, which api/index.js loads,
 * because Vercel packages a function as separate files and Node.js cannot
 * load an import without a file ending.
 */
export default { fetch: handle(app) };
