import { Hono } from "hono";

export type GenerateText = (prompt: string) => Promise<string>;

/** Example route that calls a model through the Vercel AI SDK. */
export function createAiRoutes({ generateText }: { generateText?: GenerateText }) {
  const app = new Hono();

  app.post("/ping", async (c) => {
    if (!generateText) {
      return c.json({ error: "AI is not configured. Set ANTHROPIC_API_KEY in .env." }, 503);
    }
    const body = (await c.req.json().catch(() => ({}))) as { prompt?: string };
    const text = await generateText(body.prompt ?? "Reply with one short sentence.");
    return c.json({ text });
  });

  return app;
}
