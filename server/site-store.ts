/**
 * What the whole site shares, which no one pod owns: who its administrators
 * are. The account rows themselves belong to the sign-in service; this store
 * keeps only what the app adds beside them.
 *
 * The Drizzle implementation lives here; tests use the in-memory one, which
 * keeps the same promises and never touches a database.
 */
import { asc, desc, eq } from "drizzle-orm";

import type { BannerScene, PodAccent, SiteAnnouncement } from "../shared/api";
import type {
  FontFormat,
  FontSlot,
  PictureIconSlot,
  PixelIconSlot,
} from "../shared/site";
import { NO_SITE_SWITCHES, type SiteSwitches } from "../shared/site";
import type { Database } from "./db";
import { siteAdmins, siteFonts, sitePictures, sitePixelIcons, siteSeasons, siteSettings } from "./schema";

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

  /** The uploaded picture of a slot, or null while the app's own picture stands in. */
  picture(slot: PictureIconSlot): Promise<StoredPicture | null>;
  /** Every uploaded picture. */
  pictures(): Promise<StoredPicture[]>;
  /** Saves a slot's picture, replacing the one there. */
  setPicture(picture: Omit<StoredPicture, "id">): Promise<StoredPicture>;
  /** Removes a slot's picture. False when there was none. */
  removePicture(slot: PictureIconSlot): Promise<boolean>;

  /** The uploaded pixel icon of a slot, or null while the app's own stands in. */
  pixelIcon(slot: PixelIconSlot): Promise<StoredPixelIcon | null>;
  /** Every uploaded pixel icon. */
  pixelIcons(): Promise<StoredPixelIcon[]>;
  /** Saves a slot's pixel icon, replacing the one there. */
  setPixelIcon(icon: StoredPixelIcon): Promise<StoredPixelIcon>;
  /** Removes a slot's pixel icon. False when there was none. */
  removePixelIcon(slot: PixelIconSlot): Promise<boolean>;

  /** Every season that is set up, oldest first. */
  seasons(): Promise<StoredSeason[]>;
  /** Sets up a season, or changes its setup: its number and its look. */
  setSeason(season: StoredSeason): Promise<StoredSeason>;
  /** Removes a season's setup. False when it had none. */
  removeSeason(id: string): Promise<boolean>;
}

/** A season as it is stored: its number and its look. The calendar itself stays in shared/season.ts. */
export type StoredSeason = {
  id: string;
  number: number;
  accent: PodAccent;
  scene: BannerScene;
  updatedAt: Date;
};

/** An uploaded picture as it is stored. */
export type StoredPicture = {
  slot: PictureIconSlot;
  fileName: string;
  bytes: number;
  width: number;
  height: number;
  uploadedAt: Date;
  data: Uint8Array;
  /** Changes with every upload: the moment of the upload, in milliseconds. */
  id: string;
};

/** An uploaded pixel icon as it is stored. */
export type StoredPixelIcon = {
  slot: PixelIconSlot;
  cells: string[][];
  updatedAt: Date;
};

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
    async picture(slot) {
      const [row] = await db.select().from(sitePictures).where(eq(sitePictures.slot, slot)).limit(1);
      return row ? toStoredPicture(row) : null;
    },
    async pictures() {
      return (await db.select().from(sitePictures)).map(toStoredPicture);
    },
    async setPicture(picture) {
      const values = {
        slot: picture.slot,
        data: picture.data,
        fileName: picture.fileName,
        bytes: picture.bytes,
        width: picture.width,
        height: picture.height,
        uploadedAt: picture.uploadedAt,
      };
      const [row] = await db
        .insert(sitePictures)
        .values(values)
        .onConflictDoUpdate({ target: sitePictures.slot, set: values })
        .returning();
      if (!row) throw new Error("The picture was not saved.");
      return toStoredPicture(row);
    },
    async removePicture(slot) {
      const removed = await db.delete(sitePictures).where(eq(sitePictures.slot, slot)).returning();
      return removed.length > 0;
    },
    async pixelIcon(slot) {
      const [row] = await db.select().from(sitePixelIcons).where(eq(sitePixelIcons.slot, slot)).limit(1);
      return row ? toStoredPixelIcon(row) : null;
    },
    async pixelIcons() {
      return (await db.select().from(sitePixelIcons)).map(toStoredPixelIcon);
    },
    async setPixelIcon(icon) {
      const values = { slot: icon.slot, cells: icon.cells.map((row) => [...row]), updatedAt: icon.updatedAt };
      const [row] = await db
        .insert(sitePixelIcons)
        .values(values)
        .onConflictDoUpdate({ target: sitePixelIcons.slot, set: values })
        .returning();
      if (!row) throw new Error("The pixel icon was not saved.");
      return toStoredPixelIcon(row);
    },
    async removePixelIcon(slot) {
      const removed = await db.delete(sitePixelIcons).where(eq(sitePixelIcons.slot, slot)).returning();
      return removed.length > 0;
    },
    async seasons() {
      return db.select().from(siteSeasons).orderBy(asc(siteSeasons.id));
    },
    async setSeason(season) {
      const values = {
        id: season.id,
        number: season.number,
        accent: season.accent,
        scene: season.scene,
        updatedAt: season.updatedAt,
      };
      const [row] = await db
        .insert(siteSeasons)
        .values(values)
        .onConflictDoUpdate({ target: siteSeasons.id, set: values })
        .returning();
      if (!row) throw new Error("The season was not saved.");
      return row;
    },
    async removeSeason(id) {
      const removed = await db.delete(siteSeasons).where(eq(siteSeasons.id, id)).returning();
      return removed.length > 0;
    },
  };
}

/** A stored picture row as the app reads it. The id is the moment of the upload, so it changes with every upload. */
function toStoredPicture(row: {
  slot: string;
  fileName: string;
  bytes: number;
  width: number;
  height: number;
  uploadedAt: Date;
  data: Uint8Array;
}): StoredPicture {
  return {
    slot: row.slot as PictureIconSlot,
    fileName: row.fileName,
    bytes: row.bytes,
    width: row.width,
    height: row.height,
    uploadedAt: row.uploadedAt,
    data: row.data,
    id: String(row.uploadedAt.getTime()),
  };
}

function toStoredPixelIcon(row: { slot: string; cells: string[][]; updatedAt: Date }): StoredPixelIcon {
  return { slot: row.slot as PixelIconSlot, cells: row.cells.map((cells) => [...cells]), updatedAt: row.updatedAt };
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
  const pictures = new Map<PictureIconSlot, StoredPicture>();
  const pixelIcons = new Map<PixelIconSlot, StoredPixelIcon>();
  const seasons = new Map<string, StoredSeason>();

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
    async picture(slot) {
      const picture = pictures.get(slot) ?? null;
      return picture ? { ...picture, data: new Uint8Array(picture.data) } : picture;
    },
    async pictures() {
      return [...pictures.values()].map((picture) => ({ ...picture, data: new Uint8Array(picture.data) }));
    },
    async setPicture(picture) {
      const stored: StoredPicture = {
        ...picture,
        data: new Uint8Array(picture.data),
        id: String(picture.uploadedAt.getTime()),
      };
      pictures.set(picture.slot, stored);
      return { ...stored, data: new Uint8Array(stored.data) };
    },
    async removePicture(slot) {
      return pictures.delete(slot);
    },
    async pixelIcon(slot) {
      const icon = pixelIcons.get(slot) ?? null;
      return icon ? { ...icon, cells: icon.cells.map((row) => [...row]) } : icon;
    },
    async pixelIcons() {
      return [...pixelIcons.values()].map((icon) => ({ ...icon, cells: icon.cells.map((row) => [...row]) }));
    },
    async setPixelIcon(icon) {
      const stored: StoredPixelIcon = { ...icon, cells: icon.cells.map((row) => [...row]) };
      pixelIcons.set(icon.slot, stored);
      return { ...stored, cells: stored.cells.map((row) => [...row]) };
    },
    async removePixelIcon(slot) {
      return pixelIcons.delete(slot);
    },
    async seasons() {
      return [...seasons.values()].sort((first, second) => first.id.localeCompare(second.id));
    },
    async setSeason(season) {
      const stored: StoredSeason = { ...season };
      seasons.set(season.id, stored);
      return { ...stored };
    },
    async removeSeason(id) {
      return seasons.delete(id);
    },
  };
}
