import { createAnthropic } from "@ai-sdk/anthropic";

/**
 * Builds the app's model client.
 *
 * Uses the Anthropic API format. Set AI_BASE_URL to send requests to another
 * Anthropic-compatible endpoint (for example Verda). If your provider speaks
 * the OpenAI format instead, swap `anthropic` for `createOpenAICompatible`
 * from `@ai-sdk/openai-compatible`.
 */
export function isAiConfigured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function getModel() {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }
  const options = process.env.AI_BASE_URL
    ? { apiKey, baseURL: process.env.AI_BASE_URL }
    : { apiKey };
  return createAnthropic(options)(process.env.AI_MODEL ?? "claude-sonnet-5-5");
}
