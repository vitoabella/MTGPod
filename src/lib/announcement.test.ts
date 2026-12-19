import { describe, expect, it } from "vitest";

import { ANNOUNCEMENT_STORAGE_KEY, announcementText, closeAnnouncement, isAnnouncementClosed } from "./announcement";

describe("the text of an announcement", () => {
  it("is one paragraph, with line breaks for spaces and the ends trimmed", () => {
    expect(announcementText("  Maintenance\n on   Sunday ")).toBe("Maintenance on Sunday");
  });

  it("answers null for text that is empty once trimmed, which removes the announcement", () => {
    expect(announcementText("   \n ")).toBeNull();
    expect(announcementText("")).toBeNull();
  });
});

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe("the announcements a browser has closed", () => {
  it("closes one announcement and leaves the next one open", () => {
    const storage = memoryStorage();

    expect(isAnnouncementClosed("first", storage)).toBe(false);
    closeAnnouncement("first", storage);
    expect(isAnnouncementClosed("first", storage)).toBe(true);
    expect(isAnnouncementClosed("second", storage)).toBe(false);
  });

  it("keeps a bounded list, newest first, without repeating an id", () => {
    const storage = memoryStorage();
    for (let index = 0; index < 15; index += 1) closeAnnouncement(`id-${index}`, storage);
    closeAnnouncement("id-3", storage);

    const kept = JSON.parse(storage.getItem(ANNOUNCEMENT_STORAGE_KEY) ?? "[]") as string[];
    expect(kept).toHaveLength(10);
    expect(kept[0]).toBe("id-3");
    expect(kept.filter((id) => id === "id-3")).toHaveLength(1);
    expect(isAnnouncementClosed("id-0", storage)).toBe(false);
    expect(isAnnouncementClosed("id-14", storage)).toBe(true);
  });

  it("treats a damaged or missing store as nothing closed", () => {
    expect(isAnnouncementClosed("a", memoryStorage({ [ANNOUNCEMENT_STORAGE_KEY]: "not json" }))).toBe(false);
    expect(isAnnouncementClosed("a", memoryStorage({ [ANNOUNCEMENT_STORAGE_KEY]: '{"a":1}' }))).toBe(false);
    expect(isAnnouncementClosed("a", null)).toBe(false);
  });
});
