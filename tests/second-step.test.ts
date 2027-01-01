import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import { eq } from "drizzle-orm";
import * as OTPAuth from "otpauth";

import { users, authLogs } from "../worker/core/schema/auth.schema";
import { userDevices } from "../worker/core/schema/session.schema";
import { userRoles } from "../worker/core/schema/roles.schema";
import { parseAuthConfig } from "../worker/core/config/auth.config";
import { TWO_FACTOR_METHODS } from "../worker/core/services/auth.service";
import { CODE_TTL } from "../worker/core/services/otp.service";
import { createRealDb } from "./utils/realDb";
import { createSiteApp } from "./utils/siteApp";

/**
 * Sign-in methods and the extra security asked after them (4.0.0): emailed
 * codes, the held second step (authenticator, text), trusted devices and the
 * new-device email. Through the real app on a real database; email and Twilio
 * are captured, and each test reads its code out of what would have been sent.
 */

const SECRET = "JBSWY3DPEHPK3PXP";
const PASSWORD = "a-long-enough-password";

let db: any;
let vars: Record<string, string>;
let texts: string[];
let emails: { to: string; subject: string; text: string }[];

const { call, cookieOf, json } = createSiteApp({
  db: () => db,
  env: () => ({
    ORIGIN: "https://app.test",
    TWILIO_ACCOUNT_SID: "AC123",
    TWILIO_AUTH_TOKEN: "token",
    TWILIO_FROM: "+61400000000",
    SMS_COUNTRY_CODE: "61",
    EMAIL_FROM: "site@app.test",
    EMAIL: { send: async (m: any) => void emails.push(m) },
    ...vars,
  }),
});

const codeIn = (s = "") => s.match(/\b\d{6}\b/)?.[0] ?? "";
const totpNow = () =>
  new OTPAuth.TOTP({ period: 30, secret: OTPAuth.Secret.fromBase32(SECRET) }).generate();
const cookie = (res: Response, name: string) =>
  res.headers.get("set-cookie")?.match(new RegExp(`${name}=[^;]+`))?.[0];

beforeEach(() => {
  db = createRealDb().db;
  vars = {
    AUTH_METHODS: "password,passkey,email,sms",
    AUTH_SECOND_FACTORS: "totp,sms,security_key",
    TRUSTED_DEVICE_DAYS: "30",
  };
  texts = [];
  emails = [];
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
      phoneNumber: "0412345678",
      phoneVerified: true,
      isActive: true,
      updatedAt: new Date().toISOString(),
      ...over,
    })
    .returning();
  await db.insert(userRoles).values({ userId: row.id, role: "user" });
  return row;
};
const login = (headers: Record<string, string> = {}) =>
  call("/api/auth/login", json({ email: "member@x.test", password: PASSWORD }, headers));
const verify = (pending: string, body: Record<string, unknown>, headers = {}) =>
  call("/api/auth/2fa/verify", json(body, { cookie: pending, ...headers }));

describe("the two settings", () => {
  it("keeps sign-in methods and extra security apart", () => {
    const config = parseAuthConfig({
      AUTH_METHODS: "password,email",
      AUTH_SECOND_FACTORS: "sms,security_key,bogus",
    } as any);
    expect([...config.secondFactors]).toEqual(["sms", "security_key"]);
    expect(config.methods.has("totp")).toBe(false);
    expect(config.trustedDeviceDays).toBe(30);
  });

  it("keeps the authenticator app of a site that lists totp in AUTH_METHODS", () => {
    const config = parseAuthConfig({ AUTH_METHODS: "password,totp" } as any);
    expect([...config.secondFactors]).toEqual(["totp"]);
  });

  it("never counts a texted code as one of the two factors", () => {
    expect([...TWO_FACTOR_METHODS].some((m) => m.includes("sms"))).toBe(false);
    expect([...TWO_FACTOR_METHODS].some((m) => m.includes("trusted"))).toBe(false);
    expect(TWO_FACTOR_METHODS.has("password+totp")).toBe(true);
  });
});

describe("signing in with an emailed code", () => {
  const send = (email = "member@x.test") => call("/api/auth/email-code/send", json({ email }));
  const signIn = (code: string) =>
    call("/api/auth/email-code/login", json({ email: "member@x.test", code }));

  it("signs in with the code and confirms the address", async () => {
    const user = await account({ emailVerified: false });
    expect((await send()).status).toBe(200);
    await vi.waitFor(() => expect(emails).toHaveLength(1));
    expect(emails[0].text).toContain("5 minutes");
    const res = await signIn(codeIn(emails[0].text));
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toBeTruthy();
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row.emailVerified).toBe(true);
  });

  it("answers the same for an address with no account, and sends nothing", async () => {
    await account();
    const res = await send("nobody@x.test");
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 10));
    expect(emails).toHaveLength(0);
  });

  it("expires the code after five minutes", async () => {
    await account();
    vi.useFakeTimers({ toFake: ["Date"] });
    await send();
    await vi.waitFor(() => expect(emails).toHaveLength(1));
    vi.setSystemTime(Date.now() + CODE_TTL + 1000);
    expect((await signIn(codeIn(emails[0].text))).status).toBe(401);
  });

  it("is refused unless email is a sign-in method", async () => {
    vars.AUTH_METHODS = "password";
    await account();
    expect((await send()).status).toBe(400);
  });
});

describe("the second step", () => {
  it("holds a password sign-in until the authenticator code", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    const first = await login();
    expect(first.status).toBe(403);
    expect(((await first.json()) as any).factors).toEqual(["totp"]);
    expect(cookieOf(first)).toBeUndefined();
    const pending = cookie(first, "mfa_pending")!;

    const res = await verify(pending, { factor: "totp", code: totpNow() });
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toBeTruthy();
    // The held sign-in is spent: the same cookie finishes nothing twice.
    expect((await verify(pending, { factor: "totp", code: totpNow() })).status).toBe(401);
  });

  it("finishes with a texted code when the account turned that on", async () => {
    await account({ sms2faEnabled: true });
    const first = await login();
    expect(((await first.json()) as any).factors).toEqual(["sms"]);
    const pending = cookie(first, "mfa_pending")!;

    const sent = await call("/api/auth/2fa/sms/send", json({}, { cookie: pending }));
    expect(await sent.json()).toEqual({ ending: "678" });
    const res = await verify(pending, { factor: "sms", code: codeIn(texts.at(-1)) });
    expect(res.status).toBe(200);
    const [log] = await db.select().from(authLogs).where(eq(authLogs.event, "login")).limit(1);
    expect(log.method).toBe("password+sms");
  });

  it("does not text a second step to someone who signed in by text", async () => {
    const user = await account({ sms2faEnabled: true });
    await call("/api/auth/sms/send", json({ phone: "0412345678" }));
    const res = await call(
      "/api/auth/sms/login",
      json({ phone: "0412345678", code: codeIn(texts.at(-1)) }),
    );
    expect(res.status).toBe(200);
    expect(user.id).toBeTruthy();
  });

  it("offers no text step while the mobile is unconfirmed", async () => {
    await account({ sms2faEnabled: true, phoneVerified: false });
    expect((await login()).status).toBe(200);
  });

  it("keeps asking an account that turned it on after the site stops offering it", async () => {
    vars.AUTH_SECOND_FACTORS = "totp";
    await account({ sms2faEnabled: true });
    expect((await login()).status).toBe(403);
  });

  it("gives up after five wrong codes", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET, sms2faEnabled: true });
    const pending = cookie(await login(), "mfa_pending")!;
    await call("/api/auth/2fa/sms/send", json({}, { cookie: pending }));
    const right = codeIn(texts.at(-1));
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      expect((await verify(pending, { factor: "sms", code: wrong })).status).toBe(401);
    }
    expect((await verify(pending, { factor: "sms", code: right })).status).toBe(401);
  });

  it("refuses a factor the account doesn't have", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    const pending = cookie(await login(), "mfa_pending")!;
    const res = await call("/api/auth/2fa/key/options", json({}, { cookie: pending }));
    expect(res.status).toBe(400);
  });

  it("turns text codes on only for a confirmed mobile", async () => {
    await account({ phoneVerified: false });
    const session = cookieOf(await login())!;
    const toggle = () => call("/api/auth/sms-2fa", json({ enabled: true }, { cookie: session }));
    expect((await toggle()).status).toBe(400);
    await db.update(users).set({ phoneVerified: true });
    expect((await toggle()).status).toBe(200);
    const [row] = await db.select().from(users);
    expect(row.sms2faEnabled).toBe(true);
  });
});

describe("trusted devices", () => {
  const trustedSignIn = async () => {
    const pending = cookie(await login(), "mfa_pending")!;
    const res = await verify(pending, { factor: "totp", code: totpNow(), remember: true });
    expect(res.status).toBe(200);
    return { device: cookie(res, "device_id")!, session: cookieOf(res)! };
  };

  it("skips the second step on a device the account trusted", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    const { device } = await trustedSignIn();
    expect((await login({ cookie: device })).status).toBe(200);
    // Another browser is still asked.
    expect((await login()).status).toBe(403);
  });

  it("forgets every trusted device when the password changes", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    const { device, session } = await trustedSignIn();
    const changed = await call(
      "/api/auth/change-password",
      json(
        { currentPassword: PASSWORD, newPassword: "another-long-password" },
        { cookie: `${session}; ${device}` },
      ),
    );
    expect(changed.status).toBe(200);
    const res = await call(
      "/api/auth/login",
      json({ email: "member@x.test", password: "another-long-password" }, { cookie: device }),
    );
    expect(res.status).toBe(403);
  });

  it("can be forgotten from the profile", async () => {
    await account({ totpEnabled: true, totpSecret: SECRET });
    const { device, session } = await trustedSignIn();
    const gone = await call("/api/auth/devices/trusted", {
      method: "DELETE",
      headers: { cookie: `${session}; ${device}`, origin: "https://app.test" },
    });
    expect(((await gone.json()) as any).forgotten).toBe(1);
    expect((await login({ cookie: device })).status).toBe(403);
  });

  it("is off at TRUSTED_DEVICE_DAYS=0", async () => {
    vars.TRUSTED_DEVICE_DAYS = "0";
    await account({ totpEnabled: true, totpSecret: SECRET });
    const pending = cookie(await login(), "mfa_pending")!;
    const res = await verify(pending, { factor: "totp", code: totpNow(), remember: true });
    expect((await login({ cookie: cookie(res, "device_id")! })).status).toBe(403);
  });
});

describe("new-device sign-ins", () => {
  it("emails the account when a second device signs in, not the first or a returning one", async () => {
    await account();
    const first = await login({ "user-agent": "Mozilla/5.0 (Macintosh) Firefox/120.0" });
    const device = cookie(first, "device_id")!;
    expect(await db.select().from(userDevices)).toHaveLength(1);

    await login({ cookie: device });
    await new Promise((r) => setTimeout(r, 10));
    expect(emails).toHaveLength(0);

    await login({ "user-agent": "Mozilla/5.0 (iPhone) Safari/604.1" });
    await vi.waitFor(() => expect(emails).toHaveLength(1));
    expect(emails[0].subject).toMatch(/New sign-in/);
    expect(emails[0].text).toContain("Safari on iOS");
  });
});
