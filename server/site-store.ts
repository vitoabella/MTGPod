/**
 * What the whole site shares, which no one pod owns: who its administrators
 * are. The account rows themselves belong to the sign-in service; this store
 * keeps only what the app adds beside them.
 *
 * The Drizzle implementation lives here; tests use the in-memory one, which
 * keeps the same promises and never touches a database.
 */
import { desc, eq } from "drizzle-orm";

import type { SiteAnnouncement } from "../shared/api";
import type { FontFormat, FontSlot } from "../shared/site";
import { NO_SITE_SWITCHES, type SiteSwitches } from "../shared/site";
import type { Database } from "./db";
import { siteAdmins, siteFonts, siteSettings } from "./schema";

export type StoredAdministrator = {
  userId: string;
  grantedAt: Date;
};

export interface SiteStore {
  /** Every administrator, newest first. */
  listAdministrators(): Promise<StoredAdministrator[]>;
  /** True when the account is an administrator. */
  isAdministrator(userId: string): Promise<boolean>;
  /** Appoints the account, or changes nothing when it already is one. */
  addAdministrator(userId: string, at: Date): Promise<StoredAdministrator>;
  /** Removes the account. False when it was not an administrator. */
  removeAdministrator(userId: string): Promise<boolean>;

  /** The announcement shown on every page, or null while there is none. */
  announcement(): Promise<SiteAnnouncement | null>;
  /**
   * Sets the announcement, giving it a new id so every browser shows it
   * again, or removes it when the text is null.
   */
  setAnnouncement(text: string | null, id: string, at: Date): Promise<void>;

  /** The choices that are switched off for the whole site. Every list is present, empty when all is offered. */
  switches(): Promise<SiteSwitches>;
  /** Saves the switched-off choices as a whole. */
  setSwitches(switches: SiteSwitches, at: Date): Promise<void>;

  /** The uploaded font of a slot, or null while the app's own font stands in. */
  font(slot: FontSlot): Promise<StoredFont | null>;
  /** Every uploaded font, at most one for each slot. */
  fonts(): Promise<StoredFont[]>;
  /** Saves a slot's font, replacing the one there. */
  setFont(font: Omit<StoredFont, "id">): Promise<StoredFont>;
  /** Removes a slot's font, so the app's own font stands in again. False when there was none. */
  removeFont(slot: FontSlot): Promise<boolean>;
}

/** An uploaded font as it is stored: its bytes, and what the pages need to load it. */
export type StoredFont = {
  slot: FontSlot;
  format: FontFormat;
  fileName: string;
  bytes: number;
  uploadedAt: Date;
  data: Uint8Array;
  /** Changes with every upload: the moment of the upload, in milliseconds. */
  id: string;
};

export function createSiteStore(db: Database): SiteStore {
  return {
    async listAdministrators() {
      return db.select().from(siteAdmins).orderBy(desc(siteAdmins.grantedAt));
    },
    async isAdministrator(userId) {
      const [row] = await db
        .select({ userId: siteAdmins.userId })
        .from(siteAdmins)
        .where(eq(siteAdmins.userId, userId))
        .limit(1);
      return row !== undefined;
    },
    async addAdministrator(userId, at) {
      // Appointing an administrator twice is not a mistake: the first appointment stands.
      const [row] = await db
        .insert(siteAdmins)
        .values({ userId, grantedAt: at })
        .onConflictDoNothing({ target: siteAdmins.userId })
        .returning();
      if (row) return row;
      const [existing] = await db.select().from(siteAdmins).where(eq(siteAdmins.userId, userId)).limit(1);
      if (!existing) throw new Error("The administrator was not saved.");
      return existing;
    },
    async removeAdministrator(userId) {
      const removed = await db.delete(siteAdmins).where(eq(siteAdmins.userId, userId)).returning();
      return removed.length > 0;
    },
    async announcement() {
      const [row] = await db
        .select({ announcement: siteSettings.announcement, id: siteSettings.announcementId })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1);
      if (!row || row.announcement === null || row.id === null) return null;
      return { id: row.id, text: row.announcement };
    },
    async setAnnouncement(text, id, at) {
      const changed = {
        announcement: text,
        announcementId: text === null ? null : id,
        updatedAt: at,
      };
      await db
        .insert(siteSettings)
        .values({ id: 1, ...changed })
        .onConflictDoUpdate({ target: siteSettings.id, set: changed });
    },
    async switches() {
      const [row] = await db
        .select({ switchedOff: siteSettings.switchedOff })
        .from(siteSettings)
        .where(eq(siteSettings.id, 1))
        .limit(1);
      // A row written before a list existed has no entry for it, so each list is filled in.
      return { ...NO_SITE_SWITCHES, ...(row?.switchedOff ?? {}) };
    },
    async setSwitches(switches, at) {
      const changed = { switchedOff: switches, updatedAt: at };
      await db
        .insert(siteSettings)
        .values({ id: 1, ...changed })
        .onConflictDoUpdate({ target: siteSettings.id, set: changed });
    },
    async font(slot) {
      const [row] = await db.select().from(siteFonts).where(eq(siteFonts.slot, slot)).limit(1);
      return row ? toStoredFont(row) : null;
    },
    async fonts() {
      const rows = await db.select().from(siteFonts);
      return rows.map(toStoredFont);
    },
    async setFont(font) {
      const [row] = await db
        .insert(siteFonts)
        .values({
          slot: font.slot,
          data: font.data,
          format: font.format,
          fileName: font.fileName,
          bytes: font.bytes,
          uploadedAt: font.uploadedAt,
        })
        .onConflictDoUpdate({
          target: siteFonts.slot,
          set: { data: font.data, format: font.format, fileName: font.fileName, bytes: font.bytes, uploadedAt: font.uploadedAt },
        })
        .returning();
      if (!row) throw new Error("The font was not saved.");
      return toStoredFont(row);
    },
    async removeFont(slot) {
      const removed = await db.delete(siteFonts).where(eq(siteFonts.slot, slot)).returning();
      return removed.length > 0;
    },
  };
}

/** A stored row as the app reads it. The id is the moment of the upload, so it changes with every upload. */
function toStoredFont(row: {
  slot: string;
  format: string;
  fileName: string;
  bytes: number;
  uploadedAt: Date;
  data: Uint8Array;
}): StoredFont {
  return {
    slot: row.slot as FontSlot,
    format: row.format as FontFormat,
    fileName: row.fileName,
    bytes: row.bytes,
    uploadedAt: row.uploadedAt,
    data: row.data,
    id: String(row.uploadedAt.getTime()),
  };
}

/** For tests, and for routes that run without a database. Nothing is set until a test says so. */
export function createMemorySiteStore(): SiteStore {
  const rows = new Map<string, StoredAdministrator>();
  let announcement: SiteAnnouncement | null = null;
  let switches: SiteSwitches = { ...NO_SITE_SWITCHES };
  const fonts = new Map<FontSlot, StoredFont>();

  return {
    async listAdministrators() {
      return [...rows.values()].sort((first, second) => second.grantedAt.getTime() - first.grantedAt.getTime());
    },
    async isAdministrator(userId) {
      return rows.has(userId);
    },
    async addAdministrator(userId, at) {
      const existing = rows.get(userId);
      if (existing) return existing;
      const row = { userId, grantedAt: at };
      rows.set(userId, row);
      return row;
    },
    async removeAdministrator(userId) {
      return rows.delete(userId);
    },
    async announcement() {
      return announcement ? { ...announcement } : null;
    },
    async setAnnouncement(text, id) {
      announcement = text === null ? null : { id, text };
    },
    async switches() {
      return { ...switches, trophies: [...switches.trophies] };
    },
    async setSwitches(next) {
      switches = {
        accents: [...next.accents],
        patterns: [...next.patterns],
        places: [...next.places],
        bodies: [...next.bodies],
        hairs: [...next.hairs],
        skins: [...next.skins],
        trophies: [...next.trophies],
      };
    },
    async font(slot) {
      const font = fonts.get(slot) ?? null;
      return font ? { ...font, data: new Uint8Array(font.data) } : font;
    },
    async fonts() {
      return [...fonts.values()].map((font) => ({ ...font, data: new Uint8Array(font.data) }));
    },
    async setFont(font) {
      const stored: StoredFont = { ...font, data: new Uint8Array(font.data), id: String(font.uploadedAt.getTime()) };
      fonts.set(font.slot, stored);
      return { ...stored, data: new Uint8Array(stored.data) };
    },
    async removeFont(slot) {
      return fonts.delete(slot);
    },
  };
}
