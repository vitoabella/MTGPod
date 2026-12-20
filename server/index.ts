import { existsSync } from "node:fs";

import { app } from "./live";
import { mountStatic } from "./static";

// The app itself is built in live.ts. Here it is served on a port of its own,
// as on a developer's machine and in the container, and in the container the
// same process also serves the built client.
if (existsSync("dist/index.html")) {
  mountStatic(app);
}

const port = Number(process.env.PORT ?? 3000);
console.log(`API listening on http://localhost:${port}`);

export default { port, fetch: app.fetch };
