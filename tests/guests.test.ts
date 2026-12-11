import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import { Hono } from "hono";
import { eq } from "drizzle-orm";

import app from "../worker/app";
import type { AppEnv } from "../worker/types";
import { users } from "../worker/schema/auth.schema";
import { parseAuthConfig } from "../worker/config/auth.config";
import { parseAppConfig } from "../worker/config/app.config";
import { authMiddleware } from "../worker/middleware/auth.middleware";
import { guestLink } from "../worker/services/guest.service";
import { cleanPath } from "../worker/services/analytics.service";
import { redactLinks } from "../worker/lib/utils";
import { createRealDb } from "./utils/realDb";
import { createMemoryKv } from "./utils/memoryKv";

/**
 * Guests (GUESTS_ENABLED) end to end on a real database: the real auth
 * middleware and routes, with one stand-in for a site's own guest form.
 */

const ORIGIN = "http://localhost";
let db: any;
let vars: Record<string, string>;

const env = () =>
  ({
    ORIGIN,
    APP_NAME: "Test App",
    JWT_SECRET: "test-secret-not-a-real-one",
    KV: createMemoryKv(),
    ASSETS: {},
    AUTH_METHODS: "password",
    ROLES_AVAILABLE: "user,admin",
    ROLES_DEFAULT: "user",
    ROLES_RESTRICTED: "admin",
    PASSWORD_HASH_ITERATIONS: "1000",
    ...vars,
  }) as any;

const executionCtx = { waitUntil() {}, passThroughOnException() {}, props: {} } as any;

const site = () => {
  const wrapper = new Hono<AppEnv>();
  wrapper.use("*", async (c, next) => {
    const authConfig = parseAuthConfig(c.env);
    c.set("db", db);
    c.set("app", parseAppConfig(c.env));
    c.set("authConfig", authConfig);
    c.set("isMethodEnabled", (m: string) => authConfig.methods.has(m as any));
    await next();
  });
  wrapper.use("*", authMiddleware);
  // What a site's own form (a booking, a checkout) would do.
  wrapper.post("/test/guest", async (c) => {
    const { name, phone } = await c.req.json();
    try {
      const { user, signedIn } = await c.var.auth.createGuest({
        displayName: name,
        phoneNumber: phone,
      });
      return c.json({ id: user.id, signedIn, link: await guestLink(db, ORIGIN, user.id, "/") });
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }
  });
  wrapper.route("/", app);
  return wrapper;
};

const call = (path: string, init: RequestInit = {}) =>
  site().fetch(new Request(`${ORIGIN}${path}`, init), env(), executionCtx);

const cookieOf = (res: Response) => res.headers.get("set-cookie")?.match(/auth_token=[^;]+/)?.[0];

const makeGuest = async (phone = "0412 345 678", name = "Pat") => {
  const res = await call("/test/guest", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, phone }),
  });
  return { res, body: (await res.json()) as any, cookie: cookieOf(res) };
};

const form = (data: Record<string, string>, headers: Record<string, string> = {}) => ({
  method: "POST",
  headers: {
    "content-type": "application/x-www-form-urlencoded",
    "sec-fetch-site": "same-origin",
    ...headers,
  },
  body: new URLSearchParams(data).toString(),
});

beforeEach(() => {
  db = createRealDb().db;
  vars = { GUESTS_ENABLED: "true" };
});

describe("guests", () => {
  it("are off unless GUESTS_ENABLED is on, and so are their pages", async () => {
    vars = {};
    const { res, body } = await makeGuest();
    expect(res.status).toBe(400);
    expect(body.error).toMatch(/^You need an account/);
    expect(await db.select().from(users)).toHaveLength(0);
    expect((await call(`/m/${"a".repeat(32)}`)).status).toBe(404);
  });

  it("stay off on a single-account site or when emails must be confirmed", async () => {
    vars = { GUESTS_ENABLED: "true", SINGLE_ACCOUNT: "true", BOOTSTRAP_ADMIN_EMAIL: "o@x.test" };
    expect((await makeGuest()).res.status).toBe(400);
    vars = { GUESTS_ENABLED: "true", REQUIRE_EMAIL_VERIFICATION: "true", EMAIL_FROM: "a@x.test" };
    expect((await makeGuest()).res.status).toBe(400);
  });

  it("makes a signed-in guest with a name and mobile and no email", async () => {
    const { body, cookie } = await makeGuest();
    expect(body.signedIn).toBe(true);
    expect(cookie).toBeTruthy();
    const [row] = await db.select().from(users).where(eq(users.id, body.id));
    expect(row).toMatchObject({ email: null, phoneNumber: "0412345678", displayName: "Pat" });
    expect(row.passwordHash).toBeNull();
  });

  it("gives a returning number its guest without signing anyone in", async () => {
    const first = await makeGuest("0412 345 678");
    const again = await makeGuest("0412-345-678", "Someone");
    expect(again.body).toMatchObject({ id: first.body.id, signedIn: false });
    expect(again.cookie).toBeUndefined();
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it("refuses a number that belongs to an account, and a sign-up with a guest's number", async () => {
    await db.insert(users).values({ email: "a@x.test", phoneNumber: "0499999999", isActive: true });
    const taken = await makeGuest("0499 999 999");
    expect(taken.body.error).toMatch(/^There's an account with this mobile/);

    await makeGuest("0412345678");
    const signUp = await call("/api/auth/register", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({
        email: "pat@x.test",
        password: "a-long-enough-password",
        confirmPassword: "a-long-enough-password",
        phoneNumber: "0412345678",
      }),
    });
    expect(JSON.stringify(await signUp.json())).toMatch(/already used by a guest/);
    expect(await db.select().from(users).where(eq(users.email, "pat@x.test"))).toHaveLength(0);
  });
});

describe("a guest's link", () => {
  it("shows a button on GET and signs in only on a same-site POST", async () => {
    const { body } = await makeGuest();
    const path = new URL(body.link).pathname;

    const opened = await call(path);
    expect(opened.status).toBe(200);
    expect(cookieOf(opened)).toBeUndefined();
    expect(opened.headers.get("referrer-policy")).toBe("same-origin");
    expect(opened.headers.get("cache-control")).toBe("no-store");
    expect(await opened.text()).toContain(`action="${path}"`);

    const forged = await call(path, form({ next: "/" }, { "sec-fetch-site": "cross-site" }));
    expect(forged.status).toBe(403);

    const res = await call(path, form({ next: "/profile" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/profile");
    expect(cookieOf(res)).toBeTruthy();
  });

  it("is a 404 for an unknown or malformed token", async () => {
    expect((await call(`/m/${"0".repeat(32)}`)).status).toBe(404);
    expect((await call("/m/not-a-token")).status).toBe(404);
  });

  it("is kept out of logs and analytics", () => {
    const token = "0123456789abcdef0123456789abcdef";
    expect(redactLinks(`GET /m/${token}?next=/`)).toBe("GET /m/[link]?next=/");
    expect(cleanPath(`/m/${token}?next=/x`)).toBe("/m/[link]");
  });
});

describe("guest to account", () => {
  it("makes the guest itself the account, ending its links", async () => {
    const { body, cookie } = await makeGuest();
    const headers = { cookie: cookie! };

    const page = await (await call("/register", { headers })).text();
    expect(page).toContain('action="/m/account"');
    expect(page).toContain("0412345678");

    const res = await call(
      "/m/account",
      form(
        {
          email: "Pat@X.test",
          password: "a-long-enough-password",
          confirmPassword: "a-long-enough-password",
          next: "/profile",
        },
        headers,
      ),
    );
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/profile");

    const [row] = await db.select().from(users).where(eq(users.id, body.id));
    expect(row.email).toBe("pat@x.test");
    expect(row.passwordHash).toBeTruthy();
    expect((await call(new URL(body.link).pathname)).status).toBe(404);

    const login = await call("/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({ email: "pat@x.test", password: "a-long-enough-password" }),
    });
    expect(login.status).toBe(200);
  });

  it("won't take an email that already has an account", async () => {
    await db.insert(users).values({ email: "taken@x.test", isActive: true });
    const { body, cookie } = await makeGuest();
    const res = await call(
      "/m/account",
      form(
        {
          email: "taken@x.test",
          password: "a-long-enough-password",
          confirmPassword: "a-long-enough-password",
        },
        { cookie: cookie! },
      ),
    );
    expect(res.headers.get("location")).toMatch(/^\/register/);
    const [row] = await db.select().from(users).where(eq(users.id, body.id));
    expect(row.email).toBeNull();
  });
});
