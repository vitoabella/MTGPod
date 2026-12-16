import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Context, Env, Hono, MiddlewareHandler } from "hono";
import { serveStatic, type ServeStaticOptions } from "hono/serve-static";

/**
 * Hono's static file middleware with Bun's file access plugged in.
 */
function bunServeStatic(options: ServeStaticOptions): MiddlewareHandler<Env> {
  return serveStatic({
    ...options,
    join,
    isDir: (path) => existsSync(path) && statSync(path).isDirectory(),
    getContent: async (path) => {
      const file = Bun.file(path);
      return (await file.exists()) ? file : null;
    },
  });
}

/**
 * Serves the built client from dist/ and falls back to index.html so client-side
 * routes work on refresh. Only used when the API runs on its own, as in the container.
 */
export function mountStatic(app: Hono, distDir = "dist") {
  // API paths are never pages. Anything under /api that no route matched keeps
  // the JSON 404 answer instead of falling through to index.html.
  const notFoundJson = (c: Context) => c.json({ error: "Not found" }, 404);
  app.get("/api", notFoundJson);
  app.get("/api/*", notFoundJson);

  app.get("*", bunServeStatic({ root: distDir }));
  // Client-side routes fall back to index.html. Paths that look like files
  // (missing assets) get a 404 instead of the HTML page.
  app.get(
    "*",
    (c, next) => {
      const lastSegment = c.req.path.split("/").pop() ?? "";
      return lastSegment.includes(".") ? c.text("Not found", 404) : next();
    },
    bunServeStatic({ root: distDir, path: "index.html" }),
  );
}
