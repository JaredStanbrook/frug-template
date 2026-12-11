// worker/routes/guest.tsx
//
// /m/:token, a guest's link back in, and /m/account, where a signed-in guest
// becomes an account (services/guest.service.ts says what a guest is). Both
// answer 404 unless GUESTS_ENABLED is "true".
//
// Guarded beyond the token itself (128 bits, hashed at rest, 90 days, guests
// only, ended when they make an account):
// - opening the link only shows a button; the POST signs in, so a link
//   preview gets no session;
// - a per-IP limit, so nobody can try tokens at speed;
// - the sign-in POST must come from this site, so another site cannot sign a
//   visitor into somebody's guest session;
// - a same-origin referrer policy and no caching, so the token stays here;
// - the token is kept out of request logs and analytics (index.ts,
//   analytics.service.ts).

import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";

import type { AppEnv } from "@server/types";
import { safeNextPath, withNext } from "@server/lib/next-path";
import { flashToast } from "@server/lib/htmx-helpers";
import { requireUser } from "@server/middleware/guard.middleware";
import { guestForLink } from "@server/services/guest.service";
import { GuestLinkExpired, GuestLinkPage } from "@views/pages/Guest";

export const guestRoute = new Hono<AppEnv>();

guestRoute.use("*", async (c, next) => {
  if (!c.var.authConfig.security.guests) return c.notFound();
  c.header("Referrer-Policy", "same-origin");
  c.header("Cache-Control", "no-store");
  const limiter = c.env.RATE_LIMITER;
  const ip = c.req.header("cf-connecting-ip") || "unknown";
  if (limiter && !(await limiter.limit({ key: `guest-link:${ip}` })).success) {
    return c.text("Too many tries. Give it a minute.", 429);
  }
  await next();
});

/**
 * A POST came from this site. Browsers mark every request with
 * Sec-Fetch-Site; for an older one, fall back to Origin when it sends one.
 * (Not `no-referrer` on the page: that makes the form post from origin
 * "null", which this would refuse.)
 */
const sameSite = (c: Context<AppEnv>) => {
  const site = c.req.header("Sec-Fetch-Site");
  if (site) return site === "same-origin";
  const origin = c.req.header("Origin");
  return !origin || origin === new URL(c.var.app.origin).origin;
};

const expired = (c: Context<AppEnv>) => {
  c.status(404);
  return c.render(<GuestLinkExpired />, { title: "Link expired", noindex: true });
};

/**
 * POST /m/account: a signed-in guest makes their guest an account
 * (auth.upgradeGuest). The form is /register, shown to a signed-in guest.
 * Registered before /:token, which would otherwise take "account".
 */
guestRoute.post("/account", requireUser, async (c) => {
  if (!sameSite(c)) return c.text("Forbidden", 403);
  const body = await c.req.parseBody();
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "");
  const next = safeNextPath(text("next"));
  const refuse = (message: string) => {
    flashToast(c, message, { type: "error" });
    return c.redirect(withNext("/register", next), 303);
  };
  if (!z.email().safeParse(text("email").trim()).success) {
    return refuse("That email address does not look right.");
  }
  if (text("password") !== text("confirmPassword")) return refuse("The passwords don't match.");
  try {
    await c.var.auth.upgradeGuest(text("email"), text("password"));
  } catch (e) {
    return refuse((e as Error).message);
  }
  flashToast(c, "Account created. Sign in with your email from now on.");
  return c.redirect(next, 303);
});

guestRoute.get("/:token", async (c) => {
  const token = c.req.param("token");
  if (!(await guestForLink(c.var.db, token))) return expired(c);
  const next = safeNextPath(c.req.query("next"));
  return c.render(<GuestLinkPage token={token} next={next} />, {
    title: "Welcome back",
    noindex: true,
  });
});

guestRoute.post("/:token", async (c) => {
  if (!sameSite(c)) return c.text("Forbidden", 403);
  const guest = await guestForLink(c.var.db, c.req.param("token"));
  if (!guest) return expired(c);
  const body = await c.req.parseBody();
  const next = safeNextPath(typeof body.next === "string" ? body.next : "/");
  // Roles in the token are informational; they are read from the database each request.
  await c.var.auth.createSession({ id: guest.id, roles: [] });
  return c.redirect(next, 303);
});
