/**
 * The Vercel function. Every request under /api reaches it through the
 * routing rule in vercel.json, whatever its address or method, and is handed
 * to the app by the combined code that `bun run build:function` writes
 * (server/build-vercel-function.ts); Vercel serves the built pages from
 * dist/ itself. The app is built once, when the function first wakes, and
 * wakes again as needed.
 *
 * This file is in the repository on purpose: Vercel builds a function only
 * from a file it receives with the project's sources, not from one that the
 * build writes. It is plain JavaScript for the same reason as the combined
 * code: Vercel translates each TypeScript file on its own, in a way that does
 * not suit this project (see server/build-vercel-function.ts).
 */
export { default } from "../.vercel-function/function.js";
