import { describe, it, expect, beforeEach } from "vitest";
import { Hono } from "hono";

import app from "../worker/app";
import type { AppEnv } from "../worker/types";
import {
  GRID,
  MAX_CHARS,
  RAINBOW,
  ERASER,
  decodeDesign,
  designsFromCookies,
  encodeDesign,
  simplify,
  type Design,
} from "../worker/lib/bubble-design";
import { defaultSettings, siteSettingsSchema } from "../worker/schema/settings.schema";
import { clearSettingsCache, getSettings, saveSettings } from "../worker/services/settings.service";
import { createFakeDb, createMockData } from "./utils/fakeDb";
import { createRealDb } from "./utils/realDb";

const design: Design = {
  tint: 3,
  strokes: [
    { ink: 2, width: 1, mirror: false, points: [10, 10, 20, 20, 30, 12] },
    { ink: RAINBOW, width: 3, mirror: true, points: [5, 50] },
    { ink: ERASER, width: 2, mirror: false, points: [12, 12, 18, 18] },
  ],
};

describe("bubble designs", () => {
  it("round-trip through the cookie format", () => {
    const value = encodeDesign(design);
    expect(value).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(decodeDesign(value)).toEqual(design);
  });

  it("refuse anything that is not a design", () => {
    for (const junk of [
      "",
      "hello",
      "1A",
      "2A.CBAA",
      "1A.CBA",
      "1A.CB<>",
      "1z.CBAA",
      "1A." + "CB" + "A".repeat(MAX_CHARS),
    ]) {
      expect(decodeDesign(junk), junk).toBeNull();
    }
  });

  it("read from document.cookie and from a parsed jar, within the slots allowed", () => {
    const value = encodeDesign(design);
    const cookie = `theme=dark; bub0=${value}; bub2=nonsense; bub4=${value}`;
    expect(designsFromCookies(cookie).map((d) => d.slot)).toEqual([0, 4]);
    expect(designsFromCookies(cookie, 2).map((d) => d.slot)).toEqual([0]);
    expect(designsFromCookies({ bub1: value }).map((d) => d.slot)).toEqual([1]);
  });

  it("thin a straight line to its ends", () => {
    const line = [];
    for (let i = 0; i < GRID; i++) line.push(i, i);
    expect(simplify(line)).toEqual([0, 0, GRID - 1, GRID - 1]);
  });
});

describe("site settings", () => {
  beforeEach(() => clearSettingsCache());

  it("fall back to defaults, clamp numbers and order the sizes", () => {
    expect(siteSettingsSchema.parse({})).toEqual(defaultSettings());
    const s = siteSettingsSchema.parse({
      maxBubbles: "500",
      spawnSeconds: "0.04",
      minSize: 150,
      maxSize: 40,
      palette: "plaid",
      popSound: "yes",
      siteName: "  Fizz  ",
    });
    expect(s.maxBubbles).toBe(60);
    expect(s.spawnSeconds).toBe(0.2);
    expect([s.minSize, s.maxSize]).toEqual([40, 150]);
    expect(s.palette).toBe("rainbow");
    expect(s.popSound).toBe(true);
    expect(s.siteName).toBe("Fizz");
  });

  it("are saved and read back from the database", async () => {
    const { db } = createRealDb();
    expect(await getSettings(db as any)).toEqual(defaultSettings());
    await saveSettings(db as any, { maxBubbles: 9, bubblesEnabled: false });
    await saveSettings(db as any, { maxBubbles: 12, bubblesEnabled: false });
    clearSettingsCache();
    const s = await getSettings(db as any);
    expect(s.maxBubbles).toBe(12);
    expect(s.bubblesEnabled).toBe(false);
  });
});

const createTestApp = (user: any = null, db: any = createFakeDb(createMockData())) => {
  const wrapper = new Hono<AppEnv>();
  wrapper.use("*", async (c, next) => {
    c.set("db", db);
    c.set("app", {
      name: "Test App",
      tagline: "Testing",
      locale: "en-AU",
      currency: "AUD",
      timezone: "UTC",
      origin: "http://localhost",
    });
    c.set("auth", {
      user,
      session: user ? { id: user.id } : null,
      destroySession() {},
      isRegistrationOpen: async () => false,
    } as any);
    c.set("isMethodEnabled", () => true);
    await next();
  });
  wrapper.route("/", app);
  return wrapper;
};

const env = { KV: {}, DB: {}, ASSETS: {}, APP_NAME: "Test App", ORIGIN: "http://localhost" } as any;

const request = (testApp: Hono<AppEnv>, path: string, init: RequestInit = {}) =>
  testApp.fetch(new Request(`http://localhost${path}`, init), env);

describe("bubble pages", () => {
  beforeEach(() => clearSettingsCache());

  it("float bubbles on every page, with the admin's config", async () => {
    const html = await (await request(createTestApp(), "/")).text();
    expect(html).toContain('<bubble-field id="bubble-field" hx-preserve="true">');
    const config = JSON.parse(html.match(/id="bubble-config">\s*([^<]*)</)![1]);
    expect(config.maxBubbles).toBe(defaultSettings().maxBubbles);
    // Signed out, no way in is shown: the one account signs in at /login.
    expect(html).not.toContain('href="/login"');
    expect(html).not.toContain('href="/register"');
  });

  it("leave the bubbles out when the admin turns them off, and use the admin's name", async () => {
    const { db } = createRealDb();
    await saveSettings(db as any, { bubblesEnabled: false, siteName: "Fizz" });
    const html = await (await request(createTestApp(null, db), "/")).text();
    expect(html).not.toContain("<bubble-field");
    expect(html).toContain("<title>Testing · Fizz</title>");
  });

  it("draw the visitor's saved bubbles from their cookies", async () => {
    const value = encodeDesign(design);
    const cookie = `bub1=${value}; bub3=garbage`;
    const home = await (await request(createTestApp(), "/", { headers: { cookie } })).text();
    expect(home).toContain("1 of 6 saved");
    expect(home).toContain('href="/studio?edit=1"');
    expect(home).toContain('mask="url(#saved-1-m2)"');

    const studio = await (
      await request(createTestApp(), "/studio?edit=1", { headers: { cookie } })
    ).text();
    expect(studio).toContain("<bubble-studio");
    expect(studio).toContain(`edit-design="${value}"`);
    expect(studio).toContain('hx-post="/studio/1/delete"');
  });

  it("pop a saved bubble by clearing its cookie", async () => {
    const cookie = `bub0=${encodeDesign(design)}; bub2=${encodeDesign(design)}`;
    const res = await request(createTestApp(), "/studio/2/delete", {
      method: "POST",
      headers: { cookie },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(/^bub2=; Max-Age=0; Path=\//);
    const html = await res.text();
    expect(html).toContain("1 of 6 saved");
    expect(html).not.toContain("saved-2-clip");

    const gone = await request(createTestApp(), "/studio/5/delete", {
      method: "POST",
      headers: { cookie },
    });
    expect(gone.status).toBe(404);
  });

  it("keep /admin/settings to the admin, and save what the form sends", async () => {
    const signedOut = await request(createTestApp(), "/admin/settings");
    expect(signedOut.status).toBe(302);

    const { db } = createRealDb();
    const admin = createMockData().users[0];
    const page = await request(createTestApp(admin, db), "/admin/settings");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('name="maxBubbles"');

    // Unticked boxes send nothing, and that means off.
    const saved = await request(createTestApp(admin, db), "/admin/settings", {
      method: "POST",
      body: new URLSearchParams({ maxBubbles: "7", palette: "ocean", popSound: "on" }),
    });
    expect(saved.status).toBe(302);
    clearSettingsCache();
    const s = await getSettings(db as any);
    expect(s.maxBubbles).toBe(7);
    expect(s.palette).toBe("ocean");
    expect(s.popSound).toBe(true);
    expect(s.collisions).toBe(false);
    expect(s.bubblesEnabled).toBe(false);
  });
});
