import { Hono } from "hono";

import type { SeasonLook, SiteFont, SitePicture, SitePixelIcon, SiteResponse } from "../../shared/api";
import { FONT_CONTENT_TYPES, siteOptionsOf, type FontFormat, type FontSlot } from "../../shared/site";
import { isPictureIconSlot } from "../../shared/site";
import type { SiteStore, StoredFont, StoredPicture, StoredSeason } from "../site-store";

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

/** A stored picture as the pages read it. */
export function sitePictureOf(picture: StoredPicture): SitePicture {
  return {
    slot: picture.slot,
    fileName: picture.fileName,
    bytes: picture.bytes,
    width: picture.width,
    height: picture.height,
    uploadedAt: picture.uploadedAt.toISOString(),
    id: picture.id,
  };
}

/** A stored pixel icon as the pages read it. */
export function sitePixelIconOf(icon: {
  slot: string;
  cells: string[][];
  updatedAt: Date;
}): SitePixelIcon {
  return { slot: icon.slot as SitePixelIcon["slot"], cells: icon.cells.map((row) => [...row]), updatedAt: icon.updatedAt.toISOString() };
}

/** A season's setup as the pages read it. */
export function seasonLookOf(season: StoredSeason): SeasonLook {
  return {
    id: season.id,
    number: season.number,
    accent: season.accent,
    scene: season.scene,
    updatedAt: season.updatedAt.toISOString(),
  };
}

/** True when the slot is one of the app's two text fonts. */
export function isFontSlot(value: string): value is FontSlot {
  return value === "display" || value === "body";
}

/** The headers every uploaded file is served with: its type, and permission to be kept while its address holds. */
export function fileHeaders(contentType: string, bytes: number): Record<string, string> {
  return {
    "Content-Type": contentType,
    "Content-Length": String(bytes),
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
}

/**
 * What the whole site shares, for every visitor: the announcement, what
 * pods and accounts may choose, and the fonts and icons in use. It holds
 * nothing that is not shown on the site's pages, so anyone may read it.
 */
export function createSiteRoutes({
  site,
  googleSignIn = false,
}: {
  site: SiteStore;
  googleSignIn?: boolean;
}) {
  const app = new Hono();

  app.get("/site", async (c) => {
    const [announcement, switches, fonts, pictures, pixelIcons, seasons] = await Promise.all([
      site.announcement(),
      site.switches(),
      site.fonts(),
      site.pictures(),
      site.pixelIcons(),
      site.seasons(),
    ]);
    const body: SiteResponse = {
      announcement,
      options: siteOptionsOf(switches),
      fonts: fonts.map(siteFontOf),
      pictures: pictures.map(sitePictureOf),
      pixelIcons: pixelIcons.map(sitePixelIconOf),
      seasons: seasons.map(seasonLookOf),
      googleSignIn,
    };
    return c.json(body);
  });

  /** A font file in use. Its address carries the font's id, which changes with every upload, so it may be kept for a long time. */
  app.get("/site/fonts/:slot", async (c) => {
    const slot = c.req.param("slot");
    if (!isFontSlot(slot)) return c.json({ error: "Not found" }, 404);
    const font = await site.font(slot);
    if (!font) return c.json({ error: "Not found" }, 404);

    return new Response(font.data, { status: 200, headers: fileHeaders(FONT_CONTENT_TYPES[font.format as FontFormat], font.bytes) });
  });

  /** A picture in use, served as the PNG file it was uploaded as. */
  app.get("/site/pictures/:slot", async (c) => {
    const slot = c.req.param("slot");
    if (!isPictureIconSlot(slot)) return c.json({ error: "Not found" }, 404);
    const picture = await site.picture(slot);
    if (!picture) return c.json({ error: "Not found" }, 404);

    return new Response(picture.data, { status: 200, headers: fileHeaders("image/png", picture.bytes) });
  });

  return app;
}
