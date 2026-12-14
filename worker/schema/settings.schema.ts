// worker/schema/settings.schema.ts
//
// Site settings the admin changes at /admin/settings: the site's name and the
// floating bubbles' behaviour. One JSON document per key, so adding a setting
// is a line in `siteSettingsSchema`, not a migration.

import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { z } from "zod";

import { timestampColumns } from "./common";

export const siteSetting = sqliteTable("site_setting", {
  key: text("key").primaryKey(),
  /** JSON, read through `siteSettingsSchema`. */
  value: text("value").notNull(),
  ...timestampColumns,
});

export const PALETTES = ["rainbow", "candy", "ocean", "sunset", "meadow"] as const;
export type Palette = (typeof PALETTES)[number];

/** The film colours of each palette: hue ranges in degrees, picked at random. */
export const PALETTE_HUES: Record<Palette, [number, number][]> = {
  rainbow: [[0, 360]],
  candy: [
    [300, 360],
    [180, 210],
  ],
  ocean: [[170, 250]],
  sunset: [
    [0, 50],
    [320, 360],
  ],
  meadow: [[70, 170]],
};

/**
 * A number from a form or from stored JSON: clamped into range, and the
 * default when it is missing or not a number. Settings never fail to load;
 * a bad value just falls back.
 */
const num = (min: number, max: number, fallback: number, step = 1) =>
  z.coerce
    .number()
    .refine(Number.isFinite)
    .transform((v) => Math.min(max, Math.max(min, Math.round(v / step) * step)))
    .catch(fallback);

const words = (max: number) =>
  z
    .string()
    .transform((s) => s.trim().slice(0, max))
    .catch("");

const flag = (fallback: boolean) => z.boolean().catch(fallback);

export const siteSettingsSchema = z
  .object({
    /** Overrides APP_NAME when set. */
    siteName: words(40),
    /** Overrides APP_TAGLINE when set. */
    tagline: words(140),
    bubblesEnabled: flag(true),
    maxBubbles: num(1, 60, 22),
    /** Seconds between new bubbles drifting in. */
    spawnSeconds: num(0.2, 10, 1.4, 0.1),
    /** Diameters, in CSS pixels. */
    minSize: num(20, 180, 36),
    maxSize: num(20, 180, 110),
    /** Pixels a second. */
    speed: num(10, 300, 70),
    /** 0–100: how much a bubble wanders and squishes. */
    wobble: num(0, 100, 50),
    collisions: flag(true),
    popSound: flag(true),
    palette: z.enum(PALETTES).catch("rainbow"),
    /** 0–100: the chance a new bubble is one the visitor drew. */
    customShare: num(0, 100, 60),
    /** How many drawings a visitor can keep (each is a cookie). */
    maxDesigns: num(1, 6, 6),
  })
  .transform((s) =>
    // Two sizes typed the wrong way round mean the same range.
    s.minSize > s.maxSize ? { ...s, minSize: s.maxSize, maxSize: s.minSize } : s,
  );

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export const SETTINGS_KEY = "site";
export const BOOLEAN_SETTINGS = ["bubblesEnabled", "collisions", "popSound"] as const;

export const defaultSettings = (): SiteSettings => siteSettingsSchema.parse({});

/** What the floating field in the browser needs, and nothing it does not. */
export const fieldConfig = (s: SiteSettings) => ({
  maxBubbles: s.maxBubbles,
  spawnSeconds: s.spawnSeconds,
  minSize: s.minSize,
  maxSize: s.maxSize,
  speed: s.speed,
  wobble: s.wobble,
  collisions: s.collisions,
  popSound: s.popSound,
  hues: PALETTE_HUES[s.palette],
  customShare: s.customShare,
  maxDesigns: s.maxDesigns,
});
export type FieldConfig = ReturnType<typeof fieldConfig>;
