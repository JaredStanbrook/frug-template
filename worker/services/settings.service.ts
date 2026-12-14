// worker/services/settings.service.ts
//
// Reads and saves the site settings (worker/schema/settings.schema.ts). Every
// page needs them (the layout hands the bubbles their config), so they are
// kept in memory for a short while rather than read from D1 on each request.

import { eq } from "drizzle-orm";
import type { Variables } from "../types";
import {
  SETTINGS_KEY,
  defaultSettings,
  siteSetting,
  siteSettingsSchema,
  type SiteSettings,
} from "../schema/settings.schema";

type Db = Variables["db"];

/**
 * Per isolate. A save updates it at once in the isolate that served the
 * save; other isolates pick the change up within this long.
 */
const TTL_MS = 30_000;
let cached: { at: number; value: SiteSettings } | null = null;

export async function getSettings(db: Db): Promise<SiteSettings> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  let value = defaultSettings();
  try {
    const [row] = await db
      .select({ value: siteSetting.value })
      .from(siteSetting)
      .where(eq(siteSetting.key, SETTINGS_KEY));
    if (row) value = siteSettingsSchema.parse(JSON.parse(row.value));
  } catch (err) {
    // A missing table (migrations not run yet) or a corrupt row: the site
    // still works on the defaults, and says why in the log.
    console.warn("[settings] using defaults:", err instanceof Error ? err.message : err);
  }
  cached = { at: Date.now(), value };
  return value;
}

/** Parses, stores and returns the settings exactly as they will be used. */
export async function saveSettings(db: Db, input: unknown): Promise<SiteSettings> {
  const value = siteSettingsSchema.parse(input);
  const json = JSON.stringify(value);
  const now = new Date().toISOString();
  await db
    .insert(siteSetting)
    .values({ key: SETTINGS_KEY, value: json, updatedAt: now })
    .onConflictDoUpdate({ target: siteSetting.key, set: { value: json, updatedAt: now } });
  cached = { at: Date.now(), value };
  return value;
}

/** For tests: forget the cached copy. */
export const clearSettingsCache = () => {
  cached = null;
};
