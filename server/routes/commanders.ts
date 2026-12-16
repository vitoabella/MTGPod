import { Hono } from "hono";

import { LIMITS, type CommanderSearchResponse } from "../../shared/api";
import { ScryfallUnavailableError } from "../scryfall";
import { invalid, scryfallUnavailable, type RouteDeps } from "./support";

export function createCommanderRoutes(deps: RouteDeps) {
  const app = new Hono();
  const { commanders } = deps;

  app.get("/commanders/search", async (c) => {
    const query = (c.req.query("q") ?? "").trim();
    if (query.length < 2) {
      return invalid(c, { q: "Type at least 2 characters to search." });
    }
    if (query.length > LIMITS.commanderQuery) {
      return invalid(c, { q: `Use at most ${LIMITS.commanderQuery} characters.` });
    }

    try {
      const body: CommanderSearchResponse = { cards: await commanders.search(query) };
      return c.json(body);
    } catch (error) {
      if (error instanceof ScryfallUnavailableError) return scryfallUnavailable(c);
      throw error;
    }
  });

  return app;
}
