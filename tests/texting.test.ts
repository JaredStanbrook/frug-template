import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import { eq } from "drizzle-orm";
import * as OTPAuth from "otpauth";

import { users, verificationCodes } from "../worker/core/schema/auth.schema";
import { userRoles } from "../worker/core/schema/roles.schema";
import { validateAuthConfig } from "../worker/core/config/auth.config";
import { phoneForms, sendText, toE164 } from "../worker/core/services/sms.service";
import { CODE_TRIES, checkPhoneCode, issuePhoneCode } from "../worker/core/services/otp.service";
import { createRealDb } from "./utils/realDb";
import { createSiteApp } from "./utils/siteApp";

/**
 * Texts (Twilio) for auth: the service, the codes, confirming a mobile,
 * signing in by text, and a guest's texted code. Twilio is a mocked fetch;
 * every test reads the code out of the text it would have sent.
 */

const TWILIO = {
  TWILIO_ACCOUNT_SID: "AC123",
  TWILIO_AUTH_TOKEN: "token",
  TWILIO_FROM: "+61400000000",
  SMS_COUNTRY_CODE: "61",
};

let db: any;
let vars: Record<string, string>;
let texts: { to: string; body: string; auth: string }[];

const { call, cookieOf, makeGuest, form, json } = createSiteApp({
  db: () => db,
  env: () => ({ ORIGIN: "https://app.test", ...TWILIO, ...vars }),
});

const lastCode = () => texts.at(-1)?.body.match(/\b\d{6}\b/)?.[0] ?? "";

beforeEach(() => {
  db = createRealDb().db;
  vars = { AUTH_METHODS: "password,sms,totp", TOTP_ISSUER: "Test" };
  texts = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");
      const form = new URLSearchParams(String(init.body));
      texts.push({
        to: form.get("To")!,
        body: form.get("Body")!,
        auth: new Headers(init.headers).get("authorization")!,
      });
      return new Response(JSON.stringify({ sid: "SM1" }), { status: 201 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** An account with a mobile, signed in through the real password login. */
const account = async (over: Record<string, unknown> = {}) => {
  const { hashPassword } = await import("../worker/core/lib/crypto");
  const [row] = await db
    .insert(users)
    .values({
      email: "member@x.test",
      passwordHash: await hashPassword("a-long-enough-password", 1000),
      phoneNumber: "0412345678",
      isActive: true,
      updatedAt: new Date().toISOString(),
      ...over,
    })
    .returning();
  await db.insert(userRoles).values({ userId: row.id, role: "user" });
  return row;
};
const signIn = async (email = "member@x.test") =>
  cookieOf(await call("/api/auth/login", json({ email, password: "a-long-enough-password" })))!;
const row = async (id: string) => (await db.select().from(users).where(eq(users.id, id)))[0];

describe("the text service", () => {
  it("writes numbers in international form", () => {
    expect(toE164("0412 345 678", "61")).toBe("+61412345678");
    expect(toE164("+44 7700 900123")).toBe("+447700900123");
    expect(toE164("0412345678")).toBeNull(); // no country code to add
    expect(phoneForms("+61412345678", "61")).toEqual(
      expect.arrayContaining(["+61412345678", "0412345678"]),
    );
  });

  it("sends through Twilio with basic auth, and says when it can't", async () => {
    expect(await sendText(TWILIO, { to: "0412345678", body: "hi" })).toBe(true);
    expect(texts[0]).toMatchObject({ to: "+61412345678", body: "hi" });
    expect(texts[0].auth).toBe(`Basic ${btoa("AC123:token")}`);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await sendText({ ORIGIN: "https://app.test" }, { to: "+61412345678", body: "x" })).toBe(
      false,
    );
    expect(warn.mock.calls.join(" ")).not.toContain("x\n");
    warn.mockRestore();
  });

  it("prints instead of sending in local development", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(
      await sendText({ ORIGIN: "http://localhost:3000" }, { to: "+61412", body: "code 1" }),
    ).toBe(true);
    expect(log.mock.calls.join(" ")).toContain("code 1");
    expect(texts).toHaveLength(0);
    log.mockRestore();
  });

  it("is required by the sms sign-in method", () => {
    const base = { JWT_SECRET: "x".repeat(32), AUTH_METHODS: "password,sms" };
    expect(validateAuthConfig({ ...base, ORIGIN: "https://app.test" }).errors.join()).toMatch(
      /SMS sign-in needs Twilio/,
    );
    expect(validateAuthConfig({ ...base, ...TWILIO }).errors.join()).not.toMatch(/Twilio/);
  });
});

describe("texted codes", () => {
  it("go once a minute, work once, and stop after too many wrong tries", async () => {
    const { id } = await account();
    const code = (await issuePhoneCode(db, id, "sms_login"))!;
    expect(await issuePhoneCode(db, id, "sms_login")).toBeNull();
    expect(await checkPhoneCode(db, id, "sms_login", code, { keep: true })).toBe("ok");
    expect(await checkPhoneCode(db, id, "sms_login", code)).toBe("ok");
    expect(await checkPhoneCode(db, id, "sms_login", code)).toBe("expired");

    const later = new Date(Date.now() + 61_000);
    const next = (await issuePhoneCode(db, id, "sms_login", later))!;
    const wrong = next === "000000" ? "111111" : "000000";
    for (let i = 1; i < CODE_TRIES; i++) {
      expect(await checkPhoneCode(db, id, "sms_login", wrong, { now: later })).toBe("wrong");
    }
    expect(await checkPhoneCode(db, id, "sms_login", wrong, { now: later })).toBe("used-up");
    expect(await checkPhoneCode(db, id, "sms_login", next, { now: later })).toBe("expired");
    // Stored hashed, never as typed.
    expect(JSON.stringify(await db.select().from(verificationCodes))).not.toContain(next);
  });
});

describe("confirming a mobile", () => {
  it("texts a code to the profile's number and marks it confirmed", async () => {
    const { id } = await account();
    const cookie = await signIn();
    const sent = await call("/api/auth/phone/send", json({}, { cookie }));
    expect(await sent.json()).toEqual({ ending: "678" });
    expect(texts[0].to).toBe("+61412345678");

    const bad = await call("/api/auth/phone/verify", json({ code: "x" }, { cookie }));
    expect(bad.status).toBe(400);
    const ok = await call("/api/auth/phone/verify", json({ code: lastCode() }, { cookie }));
    expect(ok.status).toBe(200);
    expect((await row(id)).phoneVerified).toBe(true);
  });

  it("forgets the confirmation when the number changes", async () => {
    const { id } = await account({ phoneVerified: true });
    const cookie = await signIn();
    const res = await call("/api/auth/me", {
      ...json({ phoneNumber: "0499 111 222" }, { cookie }),
      method: "PATCH",
    });
    expect(res.status).toBe(200);
    expect(await row(id)).toMatchObject({ phoneNumber: "0499111222", phoneVerified: false });
  });

  it("won't confirm a number another account has confirmed", async () => {
    await account({ email: "first@x.test", phoneVerified: true });
    await account({ email: "second@x.test" });
    const cookie = await signIn("second@x.test");
    const res = await call("/api/auth/phone/send", json({}, { cookie }));
    expect(JSON.stringify(await res.json())).toMatch(/Another account/);
    expect(texts).toHaveLength(0);
  });
});

describe("signing in by text", () => {
  const send = (phone: string) => call("/api/auth/sms/send", json({ phone }));
  const login = (phone: string, code: string, totpCode?: string) =>
    call("/api/auth/sms/login", json({ phone, code, totpCode }));

  it("texts a confirmed number a code that signs in", async () => {
    await account({ phoneVerified: true });
    expect((await send("+61 412 345 678")).status).toBe(200);
    expect(texts).toHaveLength(1);
    const res = await login("0412345678", lastCode());
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toBeTruthy();
    // Spent: the same code does not work twice.
    expect((await login("0412345678", lastCode())).status).toBe(401);
  });

  it("answers the same for an unknown or unconfirmed number, and texts neither", async () => {
    await account();
    const unconfirmed = await send("0412345678");
    const unknown = await send("0499999999");
    expect(unconfirmed.status).toBe(200);
    expect(await unconfirmed.json()).toEqual(await unknown.json());
    expect(texts).toHaveLength(0);
  });

  it("counts a wrong code as a failed login", async () => {
    const { id } = await account({ phoneVerified: true });
    await send("0412345678");
    const wrong = lastCode() === "000000" ? "111111" : "000000";
    expect((await login("0412345678", wrong)).status).toBe(401);
    expect((await row(id)).failedLoginAttempts).toBe(1);
  });

  it("holds the sign-in for an authenticator code, then finishes it", async () => {
    const SECRET = "JBSWY3DPEHPK3PXP";
    await account({ phoneVerified: true, totpEnabled: true, totpSecret: SECRET });
    await send("0412345678");
    const first = await login("0412345678", lastCode());
    expect(first.status).toBe(403);
    expect(await first.json()).toEqual({
      requireSecondFactor: true,
      requireTotp: true,
      factors: ["totp"],
    });
    // Held, not signed in: no session, only the cookie naming the held sign-in.
    expect(cookieOf(first)).toBeUndefined();
    const pending = first.headers.get("set-cookie")?.match(/mfa_pending=[^;]+/)?.[0];
    expect(pending).toBeTruthy();
    const totp = new OTPAuth.TOTP({
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: OTPAuth.Secret.fromBase32(SECRET),
    }).generate();
    const verify = (code: string) =>
      call("/api/auth/2fa/verify", json({ factor: "totp", code }, { cookie: pending! }));
    expect((await verify(totp === "000000" ? "111111" : "000000")).status).toBe(401);
    const res = await verify(totp);
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toBeTruthy();
  });

  it("is hidden and refused while no text can be sent", async () => {
    vars = { ...vars, TWILIO_ACCOUNT_SID: "" };
    await account({ phoneVerified: true });
    expect(await (await call("/login")).text()).not.toContain('data-tab="sms"');
    expect((await send("0412345678")).status).toBe(400);
  });

  it("is off unless sms is an AUTH_METHOD", async () => {
    vars = { AUTH_METHODS: "password" };
    await account({ phoneVerified: true });
    expect((await send("0412345678")).status).toBe(400);
    expect(texts).toHaveLength(0);
  });
});

describe("a guest's texted code", () => {
  beforeEach(() => {
    vars = { ...vars, GUESTS_ENABLED: "true" };
  });

  it("is texted by the link, and only it signs the guest in", async () => {
    const { body } = await makeGuest();
    const path = new URL(body.link).pathname;
    expect(await (await call(path)).text()).toContain("Text me a code");

    const asked = await call(path, form({ next: "/profile" }));
    expect(asked.status).toBe(200);
    expect(cookieOf(asked)).toBeUndefined();
    expect(await asked.text()).toContain("ending 678");
    expect(texts[0].to).toBe("+61412345678");

    const wrong = await call(`${path}/code`, form({ code: "abc", next: "/profile" }));
    expect(wrong.status).toBe(400);
    expect(cookieOf(wrong)).toBeUndefined();

    const res = await call(`${path}/code`, form({ code: lastCode(), next: "/profile" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/profile");
    expect(cookieOf(res)).toBeTruthy();
  });

  it("texts the link to a guest's number when someone signs up with it, once", async () => {
    await makeGuest("0412345678");
    // Its first link was minutes ago; one text in ten minutes, however often it's typed.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 11 * 60_000 });
    const signUp = () =>
      call(
        "/api/auth/register",
        json({
          email: "pat@x.test",
          password: "a-long-enough-password",
          confirmPassword: "a-long-enough-password",
          phoneNumber: "0412 345 678",
        }),
      );
    expect(JSON.stringify(await (await signUp()).json())).toMatch(/We've texted it a link/);
    expect(texts).toHaveLength(1);
    expect(texts[0].body).toMatch(/https:\/\/app\.test\/m\/[0-9a-f]{32}\?next=%2Fregister/);
    await signUp();
    expect(texts).toHaveLength(1);
  });
});
