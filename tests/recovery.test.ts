import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

vi.mock("../kits/index", () => ({ KITS: [] }));
import * as OTPAuth from "otpauth";

import { users, verificationCodes } from "../worker/core/schema/auth.schema";
import { userRoles } from "../worker/core/schema/roles.schema";
import { createRealDb } from "./utils/realDb";
import { createSiteApp } from "./utils/siteApp";

/**
 * Account recovery (4.2.0): every confirmed channel the account has is
 * checked before its password changes (an emailed link, and a texted code
 * when it has a confirmed mobile), from whichever one the person starts with.
 */

const PASSWORD = "a-long-enough-password";
const NEW = "a-brand-new-password";

let db: any;
let vars: Record<string, string>;
let texts: string[];
let emails: { to: string; subject: string; text: string }[];

const { call, form, json } = createSiteApp({
  db: () => db,
  env: () => ({
    ORIGIN: "https://app.test",
    TWILIO_ACCOUNT_SID: "AC123",
    TWILIO_AUTH_TOKEN: "token",
    TWILIO_FROM: "+61400000000",
    SMS_COUNTRY_CODE: "61",
    EMAIL_FROM: "site@app.test",
    EMAIL: { send: async (m: any) => void emails.push(m) },
    AUTH_METHODS: "password",
    ...vars,
  }),
});

const codeIn = (s = "") => s.match(/\b\d{6}\b/)?.[0] ?? "";
const linkIn = (s = "") => s.match(/reset-password\?token=([0-9a-f]+)/)?.[1] ?? "";

beforeEach(() => {
  db = createRealDb().db;
  vars = {};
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
});

it("returns a validation card only for the recovery form target", async () => {
  for (const target of ["div#forgot-card", "body"]) {
    const response = await call(
      "/forgot-password",
      form({ email: "invalid" }, { "HX-Target": target }),
    );
    expect(response.status).toBe(422);
    const html = await response.text();
    expect(html.includes("<html")).toBe(target === "body");
    expect(html).toContain('value="invalid"');
    expect(html).toContain('hx-status:422="swap:outerHTML push:false"');
  }
});

it("redirects native and htmx sign-outs to login", async () => {
  const native = await call("/web/auth/logout", form({}));
  expect(native.status).toBe(303);
  expect(native.headers.get("Location")).toBe("/login");
  const enhanced = await call("/web/auth/logout", form({}, { "HX-Request": "true" }));
  expect(enhanced.status).toBe(200);
  expect(enhanced.headers.get("HX-Redirect")).toBe("/login");
});

const account = async (over: Record<string, unknown> = {}) => {
  const { hashPassword } = await import("../worker/core/lib/crypto");
  const [row] = await db
    .insert(users)
    .values({
      email: "member@x.test",
      passwordHash: await hashPassword(PASSWORD, 1000),
      isActive: true,
      updatedAt: new Date().toISOString(),
      ...over,
    })
    .returning();
  await db.insert(userRoles).values({ userId: row.id, role: "user" });
  return row;
};
const withPhone = { phoneNumber: "+61412345678", phoneVerified: true };

const askByEmail = async () => {
  await call("/forgot-password", form({ email: "member@x.test" }));
  await vi.waitFor(() => expect(emails.some((m) => linkIn(m.text))).toBe(true));
  return linkIn(emails.find((m) => linkIn(m.text))!.text);
};
const reset = (token: string, code = "") =>
  call("/reset-password", form({ token, password: NEW, confirmPassword: NEW, code }));
const signsInWith = async (password: string) =>
  (await call("/api/auth/login", json({ email: "member@x.test", password }))).status;

describe("recovery by email", () => {
  it("resets with the link alone when the account has no confirmed mobile", async () => {
    await account();
    const token = await askByEmail();
    expect(await (await call(`/reset-password?token=${token}`)).text()).not.toContain(
      "Texted code",
    );
    expect(await (await reset(token)).text()).toContain("Password changed");
    expect(await signsInWith(NEW)).toBe(200);
    await vi.waitFor(() => expect(emails.at(-1)?.subject).toMatch(/password was reset/));
  });

  it("also needs a texted code when the account has a confirmed mobile", async () => {
    await account(withPhone);
    const token = await askByEmail();
    expect(await (await call(`/reset-password?token=${token}`)).text()).toContain("ending 678");

    // No code, or a wrong one: refused, and the link still works.
    expect(await (await reset(token)).text()).not.toContain("Password changed");
    await call("/reset-password/code", form({ token }));
    const code = codeIn(texts.at(-1));
    expect(
      await (await reset(token, code === "000000" ? "111111" : "000000")).text(),
    ).not.toContain("Password changed");
    expect(await signsInWith(PASSWORD)).toBe(200);

    expect(await (await reset(token, code)).text()).toContain("Password changed");
    expect(await signsInWith(NEW)).toBe(200);
    // Told on the phone too.
    await vi.waitFor(() => expect(texts.at(-1)).toMatch(/was just reset/));
  });

  it("still asks for the authenticator after a reset", async () => {
    const SECRET = "JBSWY3DPEHPK3PXP";
    await account({ totpEnabled: true, totpSecret: OTPAuth.Secret.fromBase32(SECRET).base32 });
    const token = await askByEmail();
    await reset(token);
    expect(await signsInWith(NEW)).toBe(403);
  });
});

describe("recovery that starts with the mobile", () => {
  it("texts a code, then emails the link, which then needs nothing more", async () => {
    await account(withPhone);
    const asked = await call("/forgot-password", form({ phone: "0412 345 678" }));
    expect(await asked.text()).toContain("Check your texts");
    await vi.waitFor(() => expect(texts).toHaveLength(1));

    const confirmed = await call(
      "/forgot-password",
      form({ phone: "0412 345 678", code: codeIn(texts[0]) }),
    );
    expect(await confirmed.text()).toContain("Check your email");
    const token = linkIn(emails.at(-1)?.text);
    expect(token).toBeTruthy();
    expect(await (await call(`/reset-password?token=${token}`)).text()).not.toContain(
      "Texted code",
    );
    expect(await (await reset(token)).text()).toContain("Password changed");
  });

  it("answers the same for a number on no account, and texts nothing", async () => {
    await account(withPhone);
    const res = await call("/forgot-password", form({ phone: "0499 999 999" }));
    expect(await res.text()).toContain("Check your texts");
    await new Promise((r) => setTimeout(r, 10));
    expect(texts).toHaveLength(0);
  });

  it("won't take an unconfirmed mobile", async () => {
    await account({ ...withPhone, phoneVerified: false });
    await call("/forgot-password", form({ phone: "0412345678" }));
    await new Promise((r) => setTimeout(r, 10));
    expect(texts).toHaveLength(0);
  });

  it("goes straight to the new password when the site can't send email", async () => {
    vars = { EMAIL_FROM: "" };
    await account(withPhone);
    expect(await (await call("/forgot-password")).text()).toContain("Mobile number");
    await call("/forgot-password", form({ phone: "0412345678" }));
    await vi.waitFor(() => expect(texts).toHaveLength(1));
    const res = await call(
      "/forgot-password",
      form({ phone: "0412345678", code: codeIn(texts[0]) }),
    );
    expect(res.status).toBe(302);
    const token = res.headers.get("location")!.match(/token=([0-9a-f]+)/)![1];
    expect(await (await reset(token)).text()).toContain("Password changed");
    expect(await db.select().from(verificationCodes)).toHaveLength(0);
  });
});
