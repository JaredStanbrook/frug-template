import { profileSections } from "../worker/site/profile";
import { describe, it, expect, vi } from "vitest";
import { Hono } from "hono";

// These assertions cover the template pages independently of installed kits.
vi.mock("../kits/index", () => ({ KITS: [] }));

import { requirePermission } from "../worker/core/middleware/guard.middleware";
import type { AppEnv } from "../worker/core/types";
import { createMockData } from "./utils/fakeDb";
import { createTestApp, get, env } from "./utils/uiApp";

/**
 * Smoke tests: every route renders without throwing, signed out and signed in.
 *
 * They exist to catch the failure this template makes easy — a view importing
 * something a route no longer provides. They are not a substitute for testing
 * your own feature logic.
 */

describe("UI pages load", () => {
  it("serves public pages to signed-out visitors", async () => {
    const testApp = createTestApp(null);

    for (const path of [
      "/",
      "/login",
      "/register",
      "/cookies",
      "/forgot-password",
      "/forgot-password?via=phone",
      "/reset-password?token=abc",
      "/verify-email?token=abc",
    ]) {
      const res = await get(testApp, path);
      expect(res.status, `GET ${path}`).toBe(200);
    }
  });

  it("closes /register and hides its link once sign-up is closed", async () => {
    const closed = createTestApp(null, undefined, false);

    const res = await get(closed, "/register");
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/login");

    // The sign-in card stops offering it. (The nav's "Create account" link does
    // not know; it lands on /register, which redirects here.)
    const login = await (await get(closed, "/login")).text();
    expect(login).not.toContain("have an account?");

    // Open by default: the prompt is there on an ordinary site.
    const open = await (await get(createTestApp(null), "/login")).text();
    expect(open).toContain("have an account?");
  });

  it("keeps emailed tokens out of the Referer, and asks before confirming", async () => {
    const testApp = createTestApp(null);
    for (const path of ["/reset-password?token=abc", "/verify-email?token=abc"]) {
      const res = await get(testApp, path);
      expect(res.headers.get("referrer-policy"), path).toBe("no-referrer");
    }
    // A mail scanner opening the link must not confirm anything: a button does.
    const html = await (await get(testApp, "/verify-email?token=abc")).text();
    expect(html).toContain('hx-post="/verify-email"');
  });

  /**
   * The sign-in and sign-up forms are sent by their islands, which load
   * after the page. A form with no method that is sent before then goes by
   * GET, and the password with it into the URL, the history and the logs.
   */
  it("never sends a sign-in or sign-up form by GET", async () => {
    const methods = ["password", "pin", "passkey", "email", "sms"];
    for (const path of ["/login", "/register"]) {
      const html = await (await get(createTestApp(null, methods), path)).text();
      const forms = html.match(/<form\b[^>]*>/g) ?? [];
      expect(forms.length, path).toBeGreaterThan(1);
      // `dialog` is the cookie dialog's close button, which sends nothing.
      for (const form of forms) expect(form, path).toMatch(/method="(post|dialog)"/);
    }

    // Sent before the island loads: back to the form, `?next=` kept.
    for (const path of ["/login?next=%2Fprofile", "/register"]) {
      const res = await createTestApp(null).fetch(
        new Request(`http://localhost${path}`, {
          method: "POST",
          headers: { origin: "http://localhost" },
          body: new URLSearchParams({ email: "a@example.com", password: "secret" }),
        }),
        env,
      );
      expect(res.status, path).toBe(303);
      expect(res.headers.get("location"), path).toBe(path);
    }
  });

  it("offers a password reset only where email can be sent", async () => {
    // The test env's ORIGIN is localhost, where emails are printed instead.
    const local = await (await get(createTestApp(null), "/login")).text();
    expect(local).toContain("/forgot-password");

    const res = await createTestApp(null).fetch(new Request("http://localhost/login"), {
      ...env,
      ORIGIN: "https://site.test",
    });
    expect(await res.text()).not.toContain("/forgot-password");
  });

  it("holds an unconfirmed user at /verify-email when confirmation is required", async () => {
    const unconfirmed = { ...createMockData().users[0], emailVerified: false };
    const strict = createTestApp(unconfirmed, undefined, true, true);

    for (const path of ["/profile", "/admin/logs"]) {
      const res = await get(strict, path);
      expect(res.status, path).toBe(302);
      expect(res.headers.get("location"), path).toBe("/verify-email");
    }
    // The page itself is reachable, or nobody could ever get past it.
    const page = await get(strict, "/verify-email");
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Send the link again");

    // Off by default: the same user goes straight in.
    expect((await get(createTestApp(unconfirmed), "/profile")).status).toBe(200);
  });

  it("carries ?next= between sign-in and sign-up, and honours it once signed in", async () => {
    const login = await (await get(createTestApp(null), "/login?next=%2Fprofile")).text();
    expect(login).toContain('href="/register?next=%2Fprofile"');
    const register = await (await get(createTestApp(null), "/register?next=%2Fprofile")).text();
    expect(register).toContain('href="/login?next=%2Fprofile"');

    const signedIn = createTestApp(createMockData().users[0]);
    const back = await get(signedIn, "/login?next=%2Fprofile");
    expect(back.headers.get("location")).toBe("/profile");
    const away = await get(signedIn, "/login?next=%2F%2Fevil.example");
    expect(away.headers.get("location")).toBe("/");
  });

  it("does not offer a restricted role on the sign-up form", async () => {
    const html = await (await get(createTestApp(null), "/register")).text();
    expect(html).not.toMatch(/<option[^>]*value="admin"/);
  });

  it("redirects signed-out visitors away from protected pages", async () => {
    const testApp = createTestApp(null);

    for (const path of ["/profile", "/admin/logs"]) {
      const res = await get(testApp, path);
      expect(res.status, `GET ${path}`).toBe(302);
      expect(res.headers.get("location"), `GET ${path}`).toBe("/login");
    }
  });

  it("only sends htmx redirects for explicit htmx requests", async () => {
    const signedOut = createTestApp(null);
    const member = createTestApp({
      ...createMockData().users[0],
      roles: ["user"],
      permissions: [],
    });
    member.get("/protected", requirePermission("notes.read"), (c) => c.text("Allowed"));
    for (const [app, path, status] of [
      [signedOut, "/profile", 401],
      [signedOut, "/admin/logs", 401],
      [member, "/admin/logs", 403],
      [member, "/protected", 403],
    ] as const) {
      const request = (value: string) =>
        app.request(path, { headers: { "HX-Request": value } }, env);
      const enhanced = await request("true");
      expect(enhanced.status).toBe(status);
      expect(enhanced.headers.get("HX-Redirect")).toBe("/login");
      const native = await request("false");
      expect(native.status).toBe(302);
      expect(native.headers.get("Location")).toBe("/login");
    }
  });

  it("serves protected pages to a signed-in admin", async () => {
    const testApp = createTestApp(createMockData().users[0]);

    for (const path of ["/", "/profile", "/admin/logs", "/admin/analytics"]) {
      const res = await get(testApp, path);
      expect(res.status, `GET ${path}`).toBe(200);
    }
  });

  it("lets an account add whichever way of signing in it hasn't got", async () => {
    const user = createMockData().users[0];
    const methods = ["password", "passkey"];
    const passwordOnly = await (await get(createTestApp(user, methods), "/profile")).text();
    expect(passwordOnly).toContain("<profile-passkey-button>");
    expect(passwordOnly).toContain("<profile-password-modal has-password");

    const keyOnly = { password: false, passkeys: 1 };
    const html = await (
      await get(createTestApp(user, methods, true, false, keyOnly), "/profile")
    ).text();
    expect(html).toContain("<profile-password-modal>");
    expect(html).toContain("None yet: you sign in another way");
    expect(html).toContain("1 saved. Add one for each device you use");
  });

  it("shows a guest how to make an account, and no sign-in methods to add", async () => {
    const guest = { ...createMockData().users[0], email: null, emailVerified: false };
    const html = await (
      await get(createTestApp(guest, ["password", "passkey"]), "/profile")
    ).text();
    expect(html).toContain('href="/register"');
    expect(html).toContain("Create an account");
    expect(html).not.toContain("<profile-passkey-button>");
  });

  it("offers signing in by text when sms is a method", async () => {
    const html = await (await get(createTestApp(null, ["password", "sms"]), "/login")).text();
    expect(html).toContain('data-tab="sms"');
    expect(html).toContain('id="sms-login-form"');
    const all = await (
      await get(createTestApp(null, ["password", "pin", "passkey", "sms"]), "/login")
    ).text();
    expect(all).toContain("grid-cols-4");
  });

  it("shows the mobile on the profile, with a way to confirm it", async () => {
    const user = { ...createMockData().users[0], phoneNumber: "0412345678", phoneVerified: false };
    const html = await (await get(createTestApp(user), "/profile")).text();
    expect(html).toContain('field="phoneNumber"');
    expect(html).toContain('value="0412345678"');
  });

  /**
   * `class="grid-cols-${n}"` in a plain JSX attribute is not interpolation —
   * it is the literal text, emitted straight into the markup. Tailwind builds
   * classes by scanning source for complete names, so it never makes that one
   * and the rule silently does nothing. Both auth pages shipped this way and
   * their tab strips stacked vertically instead of sitting in a row.
   *
   * The same text inside a Lit `html` template is real interpolation and is
   * fine, which is why this checks the rendered output rather than the source:
   * a `${...}` reaching the browser is unambiguous, wherever it came from.
   *
   * Write the whole class name, or map a value to complete names — see
   * `gridColsFor` in worker/core/views/pages/authParts.tsx.
   */
  it("renders no unevaluated template interpolation", async () => {
    const signedOut = createTestApp(null);
    const signedIn = createTestApp(createMockData().users[0]);
    // The tab strip — where this bug lives — only exists with >1 method.
    const multiMethod = createTestApp(null, ["password", "pin", "passkey"]);

    const pages: [Hono<AppEnv>, string][] = [
      [signedOut, "/"],
      [signedOut, "/login"],
      [signedOut, "/register"],
      [multiMethod, "/login"],
      [multiMethod, "/register"],
      [signedIn, "/profile"],
      [signedIn, "/admin/logs"],
      [signedOut, "/forgot-password"],
      [signedOut, "/reset-password?token=abc"],
      [signedOut, "/verify-email?token=abc"],
    ];

    for (const [testApp, path] of pages) {
      const html = await (await get(testApp, path)).text();
      const leaked = html.match(/\$\{[^}]{0,60}\}/g) ?? [];
      expect(leaked, `GET ${path} leaked an uninterpolated expression`).toEqual([]);
    }
  });

  /**
   * Not every auth method is a tab. `totp` is a second step after a successful
   * sign-in, never a choice on this screen — so "password,passkey,totp" draws
   * two tabs, and "password,totp" draws one, which is no choice at all.
   *
   * Sizing the strip by the number of enabled methods therefore left an empty
   * column, and showed a one-tab strip. Count what renders.
   */
  it("sizes the auth tab strip by the tabs it actually renders", async () => {
    const tabsFor = async (methods: string[], path: string) => {
      const html = await (await get(createTestApp(null, methods), path)).text();
      const strip = html.match(/<div[^>]*slot="tabs"[^>]*>/)?.[0];
      return { strip, tabs: (html.match(/data-tab="/g) ?? []).length };
    };

    for (const path of ["/login", "/register"]) {
      const three = await tabsFor(["password", "pin", "passkey"], path);
      expect(three.tabs, `${path} with three tabs`).toBe(3);
      expect(three.strip, `${path} with three tabs`).toContain("grid-cols-3");

      // totp is enabled but is not a tab, so this is a two-tab strip.
      const two = await tabsFor(["password", "passkey", "totp"], path);
      expect(two.tabs, `${path} with totp enabled`).toBe(2);
      expect(two.strip, `${path} with totp enabled`).toContain("grid-cols-2");

      // One real choice is no choice — no strip at all.
      const one = await tabsFor(["password", "totp"], path);
      expect(one.tabs, `${path} with one real method`).toBe(0);
      expect(one.strip, `${path} with one real method`).toBeUndefined();
    }
  });
});

it("keeps account controls and healthy sections when another section fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const start = profileSections.length;
  try {
    profileSections.push(
      async () => {
        throw new Error("private failure");
      },
      async () => ({ title: "Still available", content: "<unsafe>" }),
    );
    const response = await get(createTestApp(createMockData().users[0]), "/profile");
    const body = await response.text();
    expect(response.status).toBe(200);
    expect(body).toContain("Still available");
    expect(body).toContain("&lt;unsafe&gt;");
    expect(body).toContain("<profile-password-modal");
    expect(body).not.toContain("private failure");
  } finally {
    profileSections.splice(start);
    log.mockRestore();
  }
});
