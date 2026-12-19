import { Hono } from "hono";

import type {
  AdminResponse,
  Administrator,
  AdministratorResponse,
} from "../../shared/api";
import { LIMITS, RECENT_DAYS, isoDateDaysBefore } from "../../shared/api";
import { validateAddAdministratorInput } from "../validation";
import { healthFacts } from "./health";
import {
  conflict,
  fail,
  invalid,
  localToday,
  notAllowed,
  notFound,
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

  return app;
}
