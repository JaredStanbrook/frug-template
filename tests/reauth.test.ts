import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import { eq } from "drizzle-orm";
import * as OTPAuth from "otpauth";

import { users } from "../worker/core/schema/auth.schema";
import { userRoles } from "../worker/core/schema/roles.schema";
import { REAUTH_WINDOW } from "../worker/core/services/auth.service";
import { createRealDb } from "./utils/realDb";
import { createSiteApp } from "./utils/siteApp";

/**
 * Reauthentication (4.1.0): changing how an account signs in needs the
 * sign-in, or proving it again, from the last few minutes; and a texted or
 * emailed code never stands in for a stronger way the account has.
 */

const SECRET = "JBSWY3DPEHPK3PXP";
const PASSWORD = "a-long-enough-password";

let db: any;
let texts: string[];

const { call, cookieOf, json } = createSiteApp({
  db: () => db,
  env: () => ({
    ORIGIN: "https://app.test",
    TWILIO_ACCOUNT_SID: "AC123",
    TWILIO_AUTH_TOKEN: "token",
    TWILIO_FROM: "+61400000000",
    SMS_COUNTRY_CODE: "61",
    AUTH_METHODS: "password,sms",
    AUTH_SECOND_FACTORS: "totp,sms,security_key",
  }),
});

const codeIn = (s = "") => s.match(/\b\d{6}\b/)?.[0] ?? "";

beforeEach(() => {
  db = createRealDb().db;
  texts = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      texts.push(new URLSearchParams(String(init.body)).get("Body")!);
      return new Response("{}", { status: 201 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const account = async (over: Record<string, unknown> = {}) => {
  const { hashPassword } = await import("../worker/core/lib/crypto");
  const [row] = await db
    .insert(users)
    .values({
      email: "member@x.test",
      passwordHash: await hashPassword(PASSWORD, 1000),
      phoneNumber: "+61412345678",
      phoneVerified: true,
      isActive: true,
      updatedAt: new Date().toISOString(),
      ...over,
    })
    .returning();
  await db.insert(userRoles).values({ userId: row.id, role: "user" });
  return row;
};
const signIn = async () =>
  cookieOf(await call("/api/auth/login", json({ email: "member@x.test", password: PASSWORD })))!;
const later = () => vi.setSystemTime(Date.now() + REAUTH_WINDOW + 1000);

const as = (cookie: string) => ({
  toggle: () => call("/api/auth/sms-2fa", json({ enabled: true }, { cookie })),
  reauth: (body: Record<string, unknown>) => call("/api/auth/reauth", json(body, { cookie })),
  send: (via: string) => call("/api/auth/reauth/send", json({ via }, { cookie })),
  patch: (body: Record<string, unknown>) =>
    call("/api/auth/me", {
      method: "PATCH",
      headers: { "content-type": "application/json", origin: "https://app.test", cookie },
      body: JSON.stringify(body),
    }),
});

describe("changing sign-in settings", () => {
  it("is allowed just after signing in, and asks again once that's minutes old", async () => {
    await account();
    const me = as(await signIn());
    expect((await me.toggle()).status).toBe(200);

    later();
    const res = await me.toggle();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ requireReauth: true, methods: ["password"] });
  });

  it("goes through once the password is given again, for a few minutes", async () => {
    const user = await account();
    const me = as(await signIn());
    later();

    expect((await me.reauth({ method: "password", password: "not-it" })).status).toBe(401);
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.failedLoginAttempts).toBe(1);

    expect((await me.reauth({ method: "password", password: PASSWORD })).status).toBe(200);
    expect((await me.toggle()).status).toBe(200);
    later();
    expect((await me.toggle()).status).toBe(403);
  });

  it("takes the authenticator code where the account has one", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    // Signed in through the second step, as the account requires.
    const first = await call(
      "/api/auth/login",
      json({
        email: "member@x.test",
        password: PASSWORD,
        totpCode: new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(SECRET) }).generate(),
      }),
    );
    const me = as(cookieOf(first)!);
    later();
    const asked = await me.toggle();
    expect(((await asked.json()) as any).methods).toEqual(["password", "totp"]);
    const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(SECRET) }).generate();
    expect((await me.reauth({ method: "totp", code })).status).toBe(200);
    expect((await me.toggle()).status).toBe(200);
  });

  it("never takes a texted code from an account with a password", async () => {
    await account();
    const me = as(await signIn());
    later();
    expect((await me.send("sms")).status).toBe(400);
    expect(texts).toHaveLength(0);
    expect((await me.reauth({ method: "sms", code: "123456" })).status).toBe(401);
    expect((await me.toggle()).status).toBe(403);
  });

  it("takes a texted code from an account that signs in only by text", async () => {
    await account({ passwordHash: null });
    await call("/api/auth/sms/send", json({ phone: "0412345678" }));
    const login = await call(
      "/api/auth/sms/login",
      json({ phone: "0412345678", code: codeIn(texts.at(-1)) }),
    );
    const me = as(cookieOf(login)!);
    later();
    const asked = await me.patch({ phoneNumber: "0499999999" });
    expect(asked.status).toBe(403);
    expect(((await asked.json()) as any).methods).toEqual(["sms"]);

    vi.setSystemTime(Date.now() + 61_000); // past the one-a-minute limit
    expect(await (await me.send("sms")).json()).toEqual({ ending: "678" });
    expect((await me.reauth({ method: "sms", code: codeIn(texts.at(-1)) })).status).toBe(200);
    expect((await me.patch({ phoneNumber: "0499999999" })).status).toBe(200);
  });

  it("leaves the display name alone, and guards the mobile and deleting the account", async () => {
    await account();
    const cookie = await signIn();
    const me = as(cookie);
    later();
    expect((await me.patch({ displayName: "Sam Jones" })).status).toBe(200);
    expect((await me.patch({ phoneNumber: "0499999999" })).status).toBe(403);
    const gone = await call("/api/auth/me", {
      method: "DELETE",
      headers: { origin: "https://app.test", cookie },
    });
    expect(gone.status).toBe(403);
    expect(await db.select().from(users)).toHaveLength(1);
  });
});
