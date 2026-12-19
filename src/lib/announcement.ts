/**
 * Which announcements this browser has closed. An announcement is known by
 * its id, which changes with every new one, so closing an announcement never
 * hides the next. Only the latest few ids are kept, so the store does not
 * grow without end.
 */
export const ANNOUNCEMENT_STORAGE_KEY = "mtgpod.announcement.closed";
const KEPT = 10;

/**
 * The text of an announcement as the API keeps it: one paragraph, with line
 * breaks for spaces and the ends trimmed. Text that is empty once trimmed
 * removes the announcement, so this answers null for it.
 */
export function announcementText(text: string): string | null {
  const cleaned = text.replace(/\s+/g, " ").trim();
  return cleaned.length === 0 ? null : cleaned;
}

export type AnnouncementStorage = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): AnnouncementStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    // Private modes and blocked storage throw on access.
    return null;
  }
}

function closedIds(storage: AnnouncementStorage | null): string[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(ANNOUNCEMENT_STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** True when this browser closed the announcement with this id. */
export function isAnnouncementClosed(id: string, storage: AnnouncementStorage | null = browserStorage()): boolean {
  return closedIds(storage).includes(id);
}

/** Remembers that this browser closed the announcement with this id. */
export function closeAnnouncement(id: string, storage: AnnouncementStorage | null = browserStorage()): void {
  if (!storage) return;
  const next = [id, ...closedIds(storage).filter((closed) => closed !== id)].slice(0, KEPT);
  try {
    storage.setItem(ANNOUNCEMENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // A full or blocked store only means the announcement will show again.
  }
}
