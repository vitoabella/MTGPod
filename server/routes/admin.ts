import { randomUUID } from "node:crypto";

import { Hono } from "hono";

import type {
  AdminFontResponse,
  AdminPictureResponse,
  AdminPixelIconResponse,
  AdminPod,
  AdminPodResponse,
  AdminPodsResponse,
  AdminResponse,
  AdminSeasonResponse,
  AdminSiteResponse,
  Administrator,
  AdministratorResponse,
} from "../../shared/api";
import { LIMITS, RECENT_DAYS, isoDateDaysBefore } from "../../shared/api";
import { seasonById } from "../../shared/season";
import {
  PICTURE_MAX_BYTES,
  PICTURE_MAX_SIDE,
  fontFileNameOf,
  fontFormatOf,
  isPictureIconSlot,
  isPixelIconSlot,
  pixelIconProblem,
  pngProblem,
  switchesProblem,
  type SiteSwitches,
} from "../../shared/site";
import type { StoredPod } from "../store";
import {
  isRecord,
  validateAddAdministratorInput,
  validateSeasonInput,
  validateSetPodHiddenInput,
  validateSiteInput,
} from "../validation";
import { healthFacts } from "./health";
import { isFontSlot, seasonLookOf, siteFontOf, sitePictureOf, sitePixelIconOf } from "./site";

/** The season with this id, or null when the id is not one of the fixed calendar's. */
function seasonByIdOrNull(id: string) {
  try {
    return seasonById(id);
  } catch {
    return null;
  }
}
import {
  conflict,
  fail,
  invalid,
  localToday,
  notAllowed,
  notFound,
  podForSlug,
  readJson,
  siteAdminFor,
  type RouteDeps,
} from "./support";

/**
 * The site's administration. Every route here stands behind the same gate:
 * only an administrator is answered. Each route says what it changes and
 * answers with what the Admin page shows afterwards.
 */
export function createAdminRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { site } = deps;

  /** An administrator as the page lists them: the account's email and name beside the appointment. */
  async function administratorView(userId: string, grantedAt: Date): Promise<Administrator> {
    const profile = (await deps.accounts.profiles([userId])).get(userId);
    const identity = (await deps.accounts.identities([userId])).get(userId);
    return {
      userId,
      email: profile?.email ?? "",
      name: profile?.name ?? "",
      accountId: identity?.accountId ?? null,
      since: grantedAt.toISOString(),
    };
  }

  /** The site's figures, with the recent ones counted from a date `RECENT_DAYS` before today. */
  async function statistics() {
    const today = localToday(deps.now());
    const [counts, accounts] = await Promise.all([
      deps.store.siteCounts(isoDateDaysBefore(today, RECENT_DAYS), LIMITS.rankedPodGames),
      deps.accounts.countAccounts(),
    ]);
    return { ...counts, accounts, recentDays: RECENT_DAYS };
  }

  /** Whether the site is running well: the health check's facts beside the record of requests and errors. */
  async function health() {
    const [facts, snapshot] = await Promise.all([healthFacts(deps.db, deps.aiConfigured), deps.record.snapshot()]);
    const when = (at: number) => new Date(at).toISOString();
    return {
      startedAt: snapshot.startedAt,
      uptimeSeconds: snapshot.uptimeSeconds,
      checks: facts.checks,
      requests: {
        ...snapshot.requests,
        slowest: snapshot.requests.slowest.map((request) => ({ ...request, at: when(request.at) })),
      },
      errors: snapshot.errors.map((error) => ({ ...error, at: when(error.at) })),
    };
  }

  app.get("/admin", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const administrators = await site.listAdministrators();
    const body: AdminResponse = {
      me: admin.user.id,
      administrators: await Promise.all(
        administrators.map((administrator) => administratorView(administrator.userId, administrator.grantedAt)),
      ),
      statistics: await statistics(),
      health: await health(),
    };
    return c.json(body);
  });

  /** Appoints an account by the email it signed up with, as a pod's owner adds a member. */
  app.post("/admin/administrators", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const draft = validateAddAdministratorInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const user = await deps.accounts.userByEmail(draft.value.email);
    if (!user) {
      return fail(c, 404, "not_found", "No account uses that email.", {
        email: "No account signed up with this email.",
      });
    }
    if (await site.isAdministrator(user.id)) {
      return conflict(c, "This account is already an administrator.");
    }

    const appointed = await site.addAdministrator(user.id, deps.now());
    const body: AdministratorResponse = {
      administrator: await administratorView(appointed.userId, appointed.grantedAt),
    };
    return c.json(body, 201);
  });

  /** Removes an administrator. Nobody removes themselves: the page keeps the administrator who is using it. */
  app.delete("/admin/administrators/:userId", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const userId = c.req.param("userId");
    if (userId === admin.user.id) return notAllowed(c, "You can't remove yourself.");

    const removed = await site.removeAdministrator(userId);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  /** The site's settings, as every route that changes them answers with. */
  async function siteView(): Promise<AdminSiteResponse> {
    const [announcement, switches, fonts, pictures, pixelIcons, seasons] = await Promise.all([
      site.announcement(),
      site.switches(),
      site.fonts(),
      site.pictures(),
      site.pixelIcons(),
      site.seasons(),
    ]);
    return {
      announcement,
      switches,
      fonts: fonts.map(siteFontOf),
      pictures: pictures.map(sitePictureOf),
      pixelIcons: pixelIcons.map(sitePixelIconOf),
      seasons: seasons.map(seasonLookOf),
    };
  }

  /** The site's settings as the administrator changes them: the announcement, the choices that are offered, and the fonts and icons in use. */
  app.get("/admin/site", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    return c.json(await siteView());
  });

  app.patch("/admin/site", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const draft = validateSiteInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    if (draft.value.switches) {
      // Each list that was sent replaces its own; the others stay as they were.
      const merged: SiteSwitches = { ...(await site.switches()), ...draft.value.switches };
      const problem = switchesProblem(merged);
      if (problem) return invalid(c, { [`switches.${problem.list}`]: problem.message });
      await site.setSwitches(merged, deps.now());
    }
    if (draft.value.announcement !== undefined) {
      // Every new announcement gets a new id, so every browser shows it again.
      await site.setAnnouncement(draft.value.announcement, randomUUID(), deps.now());
    }

    return c.json(await siteView());
  });

  /**
   * Replaces a slot's font with the file in the body. What the file is, is
   * read from its first bytes and never from its name or from what the
   * request says, and its size is bounded before and after it is read.
   */
  app.put("/admin/site/fonts/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isFontSlot(slot)) return notFound(c);

    const largest = LIMITS.fontBytes;
    const declared = Number(c.req.header("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > largest) {
      return invalid(c, { file: `Use a file of at most ${Math.round(largest / 1_048_576)} MB.` });
    }

    const bytes = new Uint8Array(await c.req.arrayBuffer());
    if (bytes.length === 0) return invalid(c, { file: "Choose a font file to upload." });
    if (bytes.length > largest) {
      return invalid(c, { file: `Use a file of at most ${Math.round(largest / 1_048_576)} MB.` });
    }

    const format = fontFormatOf(bytes);
    if (!format) {
      return invalid(c, { file: "That is not a font file this app can use. Use a .woff2, .woff, .ttf or .otf file." });
    }

    const name = fontFileNameOf(c.req.query("name") ?? "", LIMITS.uploadedName);
    const stored = await site.setFont({
      slot,
      format,
      fileName: name.length > 0 ? name : `font.${format === "truetype" ? "ttf" : format}`,
      bytes: bytes.length,
      uploadedAt: deps.now(),
      data: bytes,
    });
    const body: AdminFontResponse = { font: siteFontOf(stored) };
    return c.json(body);
  });
  /** Removes a slot's font, so the app's own font stands in again. */
  app.delete("/admin/site/fonts/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isFontSlot(slot)) return notFound(c);
    const removed = await site.removeFont(slot);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  /** Replaces a picture icon with the PNG file in the body. The file is checked by its bytes and by the size its header declares. */
  app.put("/admin/site/pictures/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isPictureIconSlot(slot)) return notFound(c);

    const declared = Number(c.req.header("content-length") ?? "0");
    if (Number.isFinite(declared) && declared > PICTURE_MAX_BYTES) {
      return invalid(c, { file: `Use a picture of at most ${Math.round(PICTURE_MAX_BYTES / 1024)} KB.` });
    }

    const bytes = new Uint8Array(await c.req.arrayBuffer());
    const problem = pngProblem(bytes, PICTURE_MAX_BYTES, PICTURE_MAX_SIDE);
    if (problem) return invalid(c, { file: problem });

    const stored = await site.setPicture({
      slot,
      fileName: fontFileNameOf(c.req.query("name") ?? "", LIMITS.uploadedName) || "picture.png",
      bytes: bytes.length,
      width: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(16),
      height: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(20),
      uploadedAt: deps.now(),
      data: bytes,
    });
    const body: AdminPictureResponse = { picture: sitePictureOf(stored) };
    return c.json(body);
  });

  /** Removes a slot's picture, so the app's own picture stands in again. */
  app.delete("/admin/site/pictures/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isPictureIconSlot(slot)) return notFound(c);
    const removed = await site.removePicture(slot);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  /** Replaces a pixel icon, a glyph or a card's symbol, with the grid in the body. The grid is checked cell by cell. */
  app.put("/admin/site/pixel-icons/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isPixelIconSlot(slot)) return notFound(c);

    const body = await readJson(c);
    const cells = isRecord(body) ? body.cells : undefined;
    const problem = pixelIconProblem(cells, slot.startsWith("symbol:") ? "symbol" : "glyph");
    if (problem) return invalid(c, { cells: problem });

    const stored = await site.setPixelIcon({ slot, cells: cells as string[][], updatedAt: deps.now() });
    const answer: AdminPixelIconResponse = { icon: sitePixelIconOf(stored) };
    return c.json(answer);
  });

  /** Removes a slot's pixel icon, so the app's own stands in again. */
  app.delete("/admin/site/pixel-icons/:slot", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const slot = c.req.param("slot");
    if (!isPixelIconSlot(slot)) return notFound(c);
    const removed = await site.removePixelIcon(slot);
    if (!removed) return notFound(c);

    return c.body(null, 204);
  });

  /**
   * Sets up a season: its number and its look. A season keeps its place on
   * the fixed calendar; only what the administrator may decide is stored.
   * Null in the body removes the season's setup.
   */
  app.put("/admin/site/seasons/:id", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const id = c.req.param("id");
    const season = seasonByIdOrNull(id);
    if (!season) return invalid(c, { season: "Use a season that starts in January, May or September, such as 2026-09." });

    const draft = validateSeasonInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    if (draft.value === null) {
      const removed = await site.removeSeason(id);
      if (!removed) return notFound(c);
      const removedBody: AdminSeasonResponse = { season: null };
      return c.json(removedBody);
    }

    // A number belongs to one season.
    const clash = (await site.seasons()).find((other) => other.number === draft.value?.number && other.id !== id);
    if (clash) return conflict(c, `Season ${clash.number} is already ${seasonByIdOrNull(clash.id)?.label ?? clash.id}.`);

    const saved = await site.setSeason({ id, ...draft.value, updatedAt: deps.now() });
    const body: AdminSeasonResponse = { season: seasonLookOf(saved) };
    return c.json(body);
  });

  return app;
}

/**
 * The pods of the whole site for the administrator: finding any pod by its
 * name or its address, and hiding one from the Pods board. Hiding is the only
 * power the administrator has over a pod: its games and its settings stay
 * with its owners, and a private pod stays private.
 */
export function createAdminPodRoutes(deps: RouteDeps) {
  const app = new Hono();

  /** A pod as the list shows it: what it is, and how much it holds. */
  async function podView(pod: StoredPod): Promise<AdminPod> {
    const [roster, games, awards] = await Promise.all([
      deps.store.listPlayers(pod.id),
      deps.store.listGames(pod.id),
      deps.store.listAwards(pod.id),
    ]);
    return {
      slug: pod.slug,
      name: pod.name,
      tagline: pod.tagline,
      isPrivate: pod.isPrivate,
      hidden: pod.hiddenFromLeaderboard,
      players: roster.length,
      games: games.length,
      trophies: awards.length,
      createdAt: pod.createdAt.toISOString(),
      lastPlayedOn: games.reduce((newest, game) => (game.playedOn > newest ? game.playedOn : newest), "") || null,
    };
  }

  app.get("/admin/pods", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const query = (c.req.query("q") ?? "").trim();
    if (query.length > LIMITS.podName) {
      return invalid(c, { q: `Use at most ${LIMITS.podName} characters.` });
    }
    // With no text, the newest pods stand in the list.
    const pods = query ? await deps.store.searchPods(query) : (await deps.store.listPods()).slice(0, 50);
    const body: AdminPodsResponse = { pods: await Promise.all(pods.map(podView)) };
    return c.json(body);
  });

  app.patch("/admin/pods/:slug", async (c) => {
    const admin = await siteAdminFor(c, deps);
    if ("denied" in admin) return admin.denied;

    const draft = validateSetPodHiddenInput(await readJson(c));
    if (!draft.ok) return invalid(c, draft.fields);

    const pod = await podForSlug(deps.store, c.req.param("slug"));
    if (!pod) return notFound(c);

    const changed = await deps.store.setPodHidden(pod.id, draft.value.hidden);
    if (!changed) return notFound(c);

    const body: AdminPodResponse = { pod: await podView(changed) };
    return c.json(body);
  });

  return app;
}
