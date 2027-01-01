import { describe, it, expect, beforeEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import { eq } from "drizzle-orm";

import { users } from "../worker/core/schema/auth.schema";
import { cleanPath } from "../worker/core/services/analytics.service";
import { redactLinks } from "../worker/core/lib/utils";
import { createRealDb } from "./utils/realDb";
import { createSiteApp } from "./utils/siteApp";

/**
 * Guests (GUESTS_ENABLED) end to end on a real database: the real auth
 * middleware and routes, with one stand-in for a site's own guest form.
 * Not on localhost and without Twilio, so no texts: the link alone signs in
 * (tests/texting.test.ts covers the texted code).
 */

let db: any;
let vars: Record<string, string>;
const { call, cookieOf, makeGuest, form, json } = createSiteApp({
  db: () => db,
  env: () => ({ ORIGIN: "https://app.test", ...vars }),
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
    const signUp = await call(
      "/api/auth/register",
      json({
        email: "pat@x.test",
        password: "a-long-enough-password",
        confirmPassword: "a-long-enough-password",
        phoneNumber: "0412345678",
      }),
    );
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

    const login = await call(
      "/api/auth/login",
      json({ email: "pat@x.test", password: "a-long-enough-password" }),
    );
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
