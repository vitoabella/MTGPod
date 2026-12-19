import { Hono } from "hono";

import type { SiteFont, SiteResponse } from "../../shared/api";
import { FONT_CONTENT_TYPES, siteOptionsOf, type FontFormat, type FontSlot } from "../../shared/site";
import type { SiteStore, StoredFont } from "../site-store";

/** A stored font as the pages read it: everything but the bytes, which have their own address built from the id. */
export function siteFontOf(font: StoredFont): SiteFont {
  return {
    slot: font.slot,
    format: font.format,
    fileName: font.fileName,
    bytes: font.bytes,
    uploadedAt: font.uploadedAt.toISOString(),
    id: font.id,
  };
}

/** True when the slot is one of the app's two text fonts. */
export function isFontSlot(value: string): value is FontSlot {
  return value === "display" || value === "body";
}

/**
 * What the whole site shares, for every visitor: the announcement, what
 * pods and accounts may choose, and the fonts in use. It holds nothing that
 * is not shown on the site's pages, so anyone may read it.
 */
export function createSiteRoutes({ site }: { site: SiteStore }) {
  const app = new Hono();

  app.get("/site", async (c) => {
    const body: SiteResponse = {
      announcement: await site.announcement(),
      options: siteOptionsOf(await site.switches()),
      fonts: (await site.fonts()).map(siteFontOf),
    };
    return c.json(body);
  });

  /** A font file in use. Its address carries the font's id, which changes with every upload, so it may be kept for a long time. */
  app.get("/site/fonts/:slot", async (c) => {
    const slot = c.req.param("slot");
    if (!isFontSlot(slot)) return c.json({ error: "Not found" }, 404);
    const font = await site.font(slot);
    if (!font) return c.json({ error: "Not found" }, 404);

    return new Response(font.data, {
      status: 200,
      headers: {
        "Content-Type": FONT_CONTENT_TYPES[font.format as FontFormat],
        "Content-Length": String(font.bytes),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });

  return app;
}
