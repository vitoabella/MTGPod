import { afterEach, describe, expect, it, vi } from "vitest";

import { api, isApiRequestError } from "./api";
import { API, OWNER_KEY_HEADER } from "@shared/api";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe("the CSV export request", () => {
  it("asks for the pod's export and sends the owner key in its header", async () => {
    const captured: Array<{ url: string; init: RequestInit | undefined }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      captured.push({ url: String(input), init });
      return new Response("date,winner\n", {
        status: 200,
        headers: { "content-disposition": 'attachment; filename="thursday-night.csv"' },
      });
    }) as typeof fetch;

    const download = await api.exportGamesCsv("thursday", "owner-secret");

    expect(captured[0]?.url).toBe(API.exportCsv("thursday"));
    expect(captured[0]?.init?.headers).toMatchObject({ [OWNER_KEY_HEADER]: "owner-secret" });
    expect(download.filename).toBe("thursday-night.csv");
    expect(await download.blob.text()).toBe("date,winner\n");
  });

  it("falls back to the pod's own filename when the header is missing", async () => {
    globalThis.fetch = (async () =>
      new Response("date,winner\n", { status: 200 })) as unknown as typeof fetch;

    const download = await api.exportGamesCsv("thursday", "owner-secret");
    expect(download.filename).toBe("thursday-games.csv");
  });

  it("turns a refusal into a readable message and keeps its code", async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ code: "owner_key_required", error: "" }), {
        status: 403,
        headers: { "content-type": "application/json" },
      })) as unknown as typeof fetch;

    let caught: unknown;
    try {
      await api.exportGamesCsv("thursday", null);
    } catch (error) {
      caught = error;
    }

    expect(isApiRequestError(caught)).toBe(true);
    if (!isApiRequestError(caught)) return;
    expect(caught.code).toBe("owner_key_required");
    expect(caught.message).toContain("owner link");
  });
});
