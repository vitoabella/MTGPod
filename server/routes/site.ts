import { Hono } from "hono";

import type { SiteResponse } from "../../shared/api";
import type { SiteStore } from "../site-store";

/**
 * What the whole site shares, for every visitor. It holds nothing that is
 * not shown on the site's pages, so anyone may read it.
 */
export function createSiteRoutes({ site }: { site: SiteStore }) {
  const app = new Hono();

  app.get("/site", async (c) => {
    const body: SiteResponse = { announcement: await site.announcement() };
    return c.json(body);
  });

  return app;
}
