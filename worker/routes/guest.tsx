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
// - with texts set up, a code texted to the guest's mobile as well;
// - a per-IP limit, so nobody can try tokens or codes at speed;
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
import { checkPhoneCode, codeProblem, issuePhoneCode } from "@server/services/phone-code.service";
import { phoneEnding, sendText, textFlowsAvailable } from "@server/services/sms.service";
import { GuestCodePage, GuestLinkExpired, GuestLinkPage } from "@views/pages/Guest";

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

/** Roles in the token are informational; they are read from the database each request. */
const signIn = async (c: Context<AppEnv>, guestId: string, next: string) => {
  await c.var.auth.createSession({ id: guestId, roles: [] });
  return c.redirect(next, 303);
};

const codePage = (
  c: Context<AppEnv>,
  props: { token: string; next: string; phone: string | null; error?: string; notice?: string },
) =>
  c.render(<GuestCodePage {...props} ending={phoneEnding(props.phone)} />, {
    title: "Enter your code",
    noindex: true,
  });

const nextOf = (body: Record<string, unknown>) =>
  safeNextPath(typeof body.next === "string" ? body.next : "/");

guestRoute.get("/:token", async (c) => {
  const token = c.req.param("token");
  if (!(await guestForLink(c.var.db, token))) return expired(c);
  const next = safeNextPath(c.req.query("next"));
  return c.render(<GuestLinkPage token={token} next={next} texting={textFlowsAvailable(c.env)} />, {
    title: "Welcome back",
    noindex: true,
  });
});

/**
 * Continue. Without texts set up, holding the link is enough. With them, a
 * code goes to the guest's mobile first and only /:token/code lets them in,
 * so a forwarded or leaked link is not enough without the phone.
 */
guestRoute.post("/:token", async (c) => {
  if (!sameSite(c)) return c.text("Forbidden", 403);
  const token = c.req.param("token");
  const guest = await guestForLink(c.var.db, token);
  if (!guest) return expired(c);
  const next = nextOf(await c.req.parseBody());
  if (!textFlowsAvailable(c.env)) return signIn(c, guest.id, next);
  if (!guest.phoneNumber) return expired(c);

  const page = { token, next, phone: guest.phoneNumber };
  const code = await issuePhoneCode(c.var.db, guest.id, "guest_code");
  if (!code) {
    return codePage(c, {
      ...page,
      notice: "A code went out less than a minute ago. Give it a moment to arrive.",
    });
  }
  const sent = await sendText(c.env, {
    to: guest.phoneNumber,
    body: `Your ${c.var.app.name} code is ${code}. It works for 10 minutes. Don't share it.`,
  });
  return codePage(
    c,
    sent
      ? page
      : { ...page, error: "We couldn't text you a code just now. Try again in a minute." },
  );
});

guestRoute.post("/:token/code", async (c) => {
  if (!sameSite(c)) return c.text("Forbidden", 403);
  const token = c.req.param("token");
  const guest = await guestForLink(c.var.db, token);
  if (!guest) return expired(c);
  const body = await c.req.parseBody();
  const next = nextOf(body);
  const code = typeof body.code === "string" ? body.code : "";
  const result = await checkPhoneCode(c.var.db, guest.id, "guest_code", code);
  if (result === "ok") return signIn(c, guest.id, next);
  c.status(400);
  return codePage(c, { token, next, phone: guest.phoneNumber, error: codeProblem(result) });
});
