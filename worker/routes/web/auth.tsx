// worker/routes/web/auth.ts
import { Hono } from "hono";
import type { Context } from "hono";
import { z } from "zod";

import { Home } from "@server/views/pages/Home";
import { Login } from "@server/views/pages/Login";
import { Register } from "@server/views/pages/Register";
import { GuestAccount } from "@server/views/pages/Guest";
import type { AppEnv } from "../../types";
import { flashToast, htmxRedirect, isHtmxRequest } from "@server/lib/htmx-helpers";
import { websiteSchema } from "@server/lib/structured-data";
import { firstIssue } from "@server/lib/validator";
import { logAndSanitise } from "@server/lib/errors";
import { authRateLimit } from "@server/middleware/rate-limit.middleware";
import { emailFlowsAvailable } from "@server/services/email.service";
import { textFlowsAvailable } from "@server/services/sms.service";
import { safeNextPath, withNext } from "@server/lib/next-path";
import { revokeAllGrants } from "@server/mcp/oauth";
import {
  EmailLinkPage,
  ForgotPasswordCard,
  type ForgotPasswordState,
  ResetPasswordCard,
  VerifyEmailCard,
} from "@server/views/pages/EmailLinks";

export const webAuth = new Hono<AppEnv>();

webAuth.get("/", (c) => {
  const { app } = c.var;

  return c.render(<Home name={app.name} tagline={app.tagline} />, {
    // The home page is the site's own entry in search results. The site name
    // alone tells a searcher who has never heard of it nothing, so the title
    // says what the site is — "{tagline} · {name}" — and the tagline doubles
    // as the description. A real site should write both for its home page.
    title: app.tagline || undefined,
    description: app.tagline,
    type: "website",
    jsonLd: [websiteSchema(app)],
  });
});

// The sign-in and sign-up forms are sent by their islands (auth-login,
// auth-register) through the JSON API. A form sent before the page's script
// has run would otherwise go by GET, and its password into the URL, history
// and logs; the forms say method="post", and this sends such a stray POST
// back to the page, `?next=` and all, with nothing read from its body.
const backToForm = (c: Context) => {
  const url = new URL(c.req.url);
  return c.redirect(url.pathname + url.search, 303);
};
webAuth.post("/login", backToForm);
webAuth.post("/register", backToForm);

webAuth.get("/register", async (c) => {
  const { auth, authConfig } = c.var;
  // `?next=`: the page that sent them here, to return to once they are in.
  const next = safeNextPath(c.req.query("next"));
  // A guest (no email) signed in from their link: their own sign-up, which
  // makes the guest the account and keeps everything they did.
  if (auth.user && !auth.user.email && authConfig.security.guests) {
    if (!authConfig.methods.has("password")) return c.redirect(next);
    return c.render(
      <GuestAccount
        name={auth.user.displayName}
        phone={auth.user.phoneNumber}
        passwordPolicy={authConfig.password}
        next={next}
      />,
      { title: "Create an account", noindex: true },
    );
  }
  if (auth.user) return c.redirect(next);

  // With SINGLE_ACCOUNT on, the form only exists until the owner has signed
  // up. The API refuses regardless; this just avoids offering a form that
  // cannot succeed.
  if (!(await auth.isRegistrationOpen())) return c.redirect(withNext("/login", next));

  const props = {
    methods: Array.from(authConfig.methods),
    // A restricted role would only be refused on submit, so do not offer it.
    roles: (authConfig.roles?.available || ["user"]).filter(
      (role) => !(authConfig.roles?.restricted || []).includes(role),
    ),
    defaultRole: authConfig.roles?.default || "user",
    // The form should state the rule it will be judged by. Without this the
    // page advertised a minimum of 8 while the server enforced whatever
    // PASSWORD_MIN_LENGTH said, so the only way to learn the real rule was to
    // be rejected by it.
    passwordPolicy: authConfig.password,
    next,
  };
  return c.render(<Register {...props} />, {
    title: "Create Account",
  });
});

webAuth.get("/login", async (c) => {
  const { auth, authConfig } = c.var;
  const next = safeNextPath(c.req.query("next"));
  if (auth.user) return c.redirect(next);

  const props = {
    // No tab for a code that can't be sent: it would promise one that never comes.
    methods: Array.from(authConfig.methods).filter(
      (m) =>
        (m !== "sms" || textFlowsAvailable(c.env)) && (m !== "email" || emailFlowsAvailable(c.env)),
    ),
    trustedDeviceDays: authConfig.trustedDeviceDays,
    registrationOpen: await auth.isRegistrationOpen(),
    passwordReset: emailFlowsAvailable(c.env),
    next,
  };
  return c.render(<Login {...props} />, {
    title: "Sign In",
  });
});
webAuth.post("/web/auth/logout", async (c) => {
  // 1. Clear Cookies/Session
  const { auth } = c.var;
  // Awaited: this revokes the session row, and an un-awaited promise can be
  // dropped when the response goes out — leaving a "logged out" user whose
  // token still works.
  await auth.destroySession();

  flashToast(c, "Logged out successfully", {
    type: "success",
  });
  return isHtmxRequest(c) ? htmxRedirect(c, "/login") : c.redirect("/login", 303);
});

// ==========================================
// EMAILED LINKS: FORGOT PASSWORD, CONFIRM EMAIL
// ==========================================

/**
 * A card from views/pages/EmailLinks. Its own form names it as the HTMX
 * target and gets the card alone; anything else, a boosted link or a plain
 * form post included, gets the whole page.
 */
const card = (c: Context<AppEnv>, id: string, title: string, node: unknown) => {
  c.header("Vary", "HX-Target", { append: true });
  return c.req.header("HX-Target") === `div#${id}`
    ? c.html(node as any)
    : c.render(<EmailLinkPage>{node}</EmailLinkPage>, { title });
};

/**
 * For the two pages whose URL carries a token: nothing the page loads or
 * links to is told the URL it came from.
 */
const hideToken = (c: Context<AppEnv>) => c.header("Referrer-Policy", "no-referrer");

const field = (body: Record<string, unknown>, name: string) =>
  typeof body[name] === "string" ? (body[name] as string) : "";

const forgotForm = z.object({ email: z.email("That email address does not look right") });

// Recovery starts from the email or, where texts work, the confirmed mobile
// (docs/sign-in.md, "Recovery"). Either way, every confirmed channel the
// account has is checked before the password changes.
const forgotStart = (c: Context<AppEnv>, via?: string): ForgotPasswordState => {
  const emailing = emailFlowsAvailable(c.env);
  const texting = textFlowsAvailable(c.env);
  if (texting && (via === "phone" || !emailing)) return { step: "phone", byEmail: emailing };
  return emailing ? { step: "form", byPhone: texting } : { step: "unavailable" };
};

webAuth.get("/forgot-password", (c) => {
  if (!c.var.authConfig.methods.has("password")) return c.redirect("/login");
  const state = forgotStart(c, c.req.query("via"));
  return card(c, "forgot-card", "Reset your password", <ForgotPasswordCard {...state} />);
});

webAuth.post("/forgot-password", authRateLimit, async (c) => {
  const { auth, authConfig } = c.var;
  if (!authConfig.methods.has("password")) return c.redirect("/login");
  const show = (state: ForgotPasswordState) =>
    card(c, "forgot-card", "Reset your password", <ForgotPasswordCard {...state} />);

  const body = await c.req.parseBody();
  const phone = field(body, "phone").trim();

  if (phone) {
    if (!textFlowsAvailable(c.env)) return show(forgotStart(c));
    const code = field(body, "code").trim();
    if (!code) {
      // The same answer for any number, the texting done after the response.
      auth.afterResponse(auth.requestPhoneRecovery(phone));
      return show({ step: "phone-code", phone });
    }
    try {
      const result = await auth.confirmPhoneRecovery(phone, code);
      if ("emailed" in result) return show({ step: "phone-emailed" });
      const to = `/reset-password?token=${result.token}`;
      return isHtmxRequest(c) ? htmxRedirect(c, to) : c.redirect(to);
    } catch (e) {
      return show({
        step: "phone-code",
        phone,
        error: logAndSanitise("auth.recover.phone", e, "That code didn't work."),
      });
    }
  }

  if (!emailFlowsAvailable(c.env)) return show(forgotStart(c));
  const parsed = forgotForm.safeParse({ email: field(body, "email").trim() });
  if (!parsed.success) {
    c.status(422);
    return show({
      step: "form",
      error: firstIssue(parsed.error),
      email: field(body, "email"),
      byPhone: textFlowsAvailable(c.env),
    });
  }

  // The same answer whether or not the address has an account, and the work
  // done after the response, so neither the words nor the time tell.
  auth.afterResponse(auth.requestPasswordReset(parsed.data.email));
  return show({ step: "sent", email: parsed.data.email });
});

/** The reset form, with the texted-code step when the account needs one. */
const resetForm = async (
  c: Context<AppEnv>,
  token: string,
  extra: { error?: string; codeSent?: boolean } = {},
) => {
  const checks = await c.var.auth.resetChecks(token);
  return card(
    c,
    "reset-card",
    "Choose a new password",
    <ResetPasswordCard
      step="form"
      token={token}
      policy={c.var.authConfig.password}
      phoneEnding={checks?.phoneEnding}
      {...extra}
    />,
  );
};

webAuth.get("/reset-password", (c) => {
  const token = c.req.query("token");
  if (!token || !c.var.authConfig.methods.has("password")) return c.redirect("/forgot-password");
  hideToken(c);
  return resetForm(c, token);
});

webAuth.post("/reset-password/code", authRateLimit, async (c) => {
  hideToken(c);
  const token = field(await c.req.parseBody(), "token");
  if (!token || !c.var.authConfig.methods.has("password")) return c.redirect("/forgot-password");
  try {
    await c.var.auth.sendResetCode(token);
    return resetForm(c, token, { codeSent: true });
  } catch (e) {
    return resetForm(c, token, { error: logAndSanitise("auth.reset.code", e) });
  }
});

webAuth.post("/reset-password", authRateLimit, async (c) => {
  const { auth, authConfig } = c.var;
  hideToken(c);
  const body = await c.req.parseBody();
  const token = field(body, "token");
  if (!token || !authConfig.methods.has("password")) return c.redirect("/forgot-password");

  const again = (error: string) => resetForm(c, token, { error, codeSent: !!field(body, "code") });

  const password = field(body, "password");
  if (password !== field(body, "confirmPassword")) {
    c.status(422);
    return again("The two passwords do not match.");
  }

  let userId: string;
  try {
    userId = await auth.resetPassword(token, password, field(body, "code").trim());
  } catch (e) {
    return again(logAndSanitise("auth.reset", e, "Could not change the password. Try again."));
  }
  // A reset ends every session; connected MCP apps hold tokens too.
  await revokeAllGrants(c.env, userId);

  // The reset ended every session, this browser's too; clear its cookie to match.
  if (auth.user) await auth.destroySession();
  return card(c, "reset-card", "Password changed", <ResetPasswordCard step="done" />);
});

webAuth.get("/verify-email", (c) => {
  const { auth, authConfig } = c.var;
  const show = (state: Parameters<typeof VerifyEmailCard>[0]) =>
    card(c, "verify-card", "Confirm your email", <VerifyEmailCard {...state} />);

  // From the email. A button, not an immediate confirm: mail scanners open
  // links on their own, and one should not confirm an address that somebody
  // else signed up with.
  const token = c.req.query("token");
  if (token) {
    hideToken(c);
    return show({ step: "confirm", token });
  }

  const user = auth.user;
  if (!user) return c.redirect("/login");
  if (user.emailVerified) return show({ step: "done", signedIn: true });
  return show({
    step: "pending",
    email: user.email ?? "",
    required: authConfig.security.requireEmailVerification,
    canSend: emailFlowsAvailable(c.env),
  });
});

webAuth.post("/verify-email", authRateLimit, async (c) => {
  const { auth } = c.var;
  const show = (state: Parameters<typeof VerifyEmailCard>[0]) =>
    card(c, "verify-card", "Confirm your email", <VerifyEmailCard {...state} />);
  hideToken(c);

  try {
    await auth.verifyEmail(field(await c.req.parseBody(), "token"));
    return show({ step: "done", signedIn: !!auth.user });
  } catch (e) {
    const user = auth.user;
    // Already confirmed (the link clicked twice): nothing went wrong.
    if (user?.emailVerified) return show({ step: "done", signedIn: true });
    return show({
      step: "invalid",
      message: logAndSanitise("auth.verify-email", e, "Could not confirm the email. Try again."),
      signedIn: !!user,
      canResend: !!user && emailFlowsAvailable(c.env),
    });
  }
});

/** Not behind `requireUser`: that would send an unconfirmed user straight back here. */
webAuth.post("/verify-email/resend", authRateLimit, async (c) => {
  const { auth, authConfig } = c.var;
  const user = auth.user;
  if (!user) {
    if (isHtmxRequest(c)) return htmxRedirect(c, "/login");
    return c.redirect("/login");
  }

  const outcome = await auth.sendEmailVerification(user);
  if (outcome === "verified") {
    return card(c, "verify-card", "Confirm your email", <VerifyEmailCard step="done" signedIn />);
  }

  const notice = {
    sent: "A new link is on its way.",
    too_soon:
      "A link went out less than a minute ago. Give it a moment, and check your spam folder.",
    unavailable: "The link could not be sent just now. Try again in a while.",
  }[outcome];

  return card(
    c,
    "verify-card",
    "Confirm your email",
    <VerifyEmailCard
      step="pending"
      email={user.email ?? ""}
      notice={notice}
      required={authConfig.security.requireEmailVerification}
      canSend={emailFlowsAvailable(c.env)}
    />,
  );
});
