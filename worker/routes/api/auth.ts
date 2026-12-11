// worker/routes/auth.ts
import { Hono } from "hono";
import { z } from "zod";
import { csrf } from "hono/csrf";
import { zValidator } from "@server/lib/validator";
import {
  loginUserSchema,
  registerUserSchema,
  registerPasskeyOptionsSchema,
  registerPasskeyVerifySchema,
  loginPasskeyOptionsSchema,
  loginPasskeyVerifySchema,
  safeUserSchema,
  updateUserProfileSchema,
  changePasswordRequestSchema,
  changePinRequestSchema,
  verifyTotpSchema,
} from "../../schema/auth.schema";
import type { AppEnv } from "../../types";
import { logAndSanitise } from "@server/lib/errors";
import { authRateLimit } from "@server/middleware/rate-limit.middleware";
import { revokeAllGrants } from "@server/mcp/oauth";

/** A mobile number as typed: digits, an optional +, and spacing. */
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[\d\s().-]{8,20}$/, "Enter a mobile number, like 0412 345 678");

// --- Routes ---
export const passkey = new Hono<AppEnv>()
  .use("*", async (c, next) => {
    // Middleware check
    const isMethodEnabled = c.get("isMethodEnabled");
    if (!isMethodEnabled("passkey")) {
      return c.json({ error: "Passkey auth is not enabled" }, 404);
    }
    await next();
  })

  // 1. Register Options
  .post("/register/options", zValidator("json", registerPasskeyOptionsSchema), async (c) => {
    try {
      const { email, displayName } = c.req.valid("json");
      const { auth } = c.var;

      const result = await auth.generatePasskeyRegistrationOptions(email, displayName);

      // Return options directly, challengeId is included in result
      return c.json({ ...result.options, challengeId: result.challengeId });
    } catch (e: any) {
      return c.json(
        {
          error: logAndSanitise(
            "passkey.register.options",
            e,
            "Registration initialization failed",
          ),
        },
        400,
      );
    }
  })

  // 2. Register Verify
  .post("/register/verify", zValidator("json", registerPasskeyVerifySchema), async (c) => {
    try {
      const { email, displayName, role, response, challengeId } = c.req.valid("json");
      const { auth } = c.var;

      const { user, requiresVerification, verified } = await auth.verifyPasskeyRegistration(
        email,
        role,
        response as any,
        challengeId,
        displayName,
      );

      // One session, opened here as for every other way of signing up.
      await auth.createSession({ id: user.id, roles: user.roles });

      return c.json({ user, requiresVerification, verified });
    } catch (e: any) {
      return c.json(
        { error: logAndSanitise("passkey.register.verify", e, "Registration verification failed") },
        400,
      );
    }
  })

  // Another passkey, on the account that's signed in (made with a password, say).
  .post("/add/options", async (c) => {
    if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
    try {
      const result = await c.var.auth.generatePasskeyAddOptions();
      return c.json({ ...result.options, challengeId: result.challengeId });
    } catch (e: any) {
      return c.json(
        { error: logAndSanitise("passkey.add.options", e, "Couldn't start adding a passkey") },
        400,
      );
    }
  })
  .post(
    "/add/verify",
    zValidator("json", registerPasskeyVerifySchema.pick({ response: true, challengeId: true })),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      try {
        const { response, challengeId } = c.req.valid("json");
        await c.var.auth.verifyPasskeyAdd(response as any, challengeId);
        return c.json({ success: true });
      } catch (e: any) {
        return c.json(
          { error: logAndSanitise("passkey.add.verify", e, "Couldn't add that passkey") },
          400,
        );
      }
    },
  )

  // 3. Login Options
  .post("/login/options", zValidator("json", loginPasskeyOptionsSchema), async (c) => {
    try {
      const { email } = c.req.valid("json");
      const { auth } = c.var;

      const result = await auth.generatePasskeyLoginOptions(email);

      return c.json({ ...result.options, challengeId: result.challengeId });
    } catch (e: any) {
      return c.json(
        { error: logAndSanitise("passkey.login.options", e, "Login initialization failed") },
        400,
      );
    }
  })

  // 4. Login Verify
  .post("/login/verify", zValidator("json", loginPasskeyVerifySchema), async (c) => {
    try {
      const { email, response, challengeId } = c.req.valid("json");
      const { auth } = c.var;

      const { user } = await auth.verifyPasskeyLogin(email, response as any, challengeId);

      // Set Cookie
      await auth.createSession(user);

      return c.json(user);
    } catch (e: any) {
      return c.json(
        { error: logAndSanitise("passkey.login.verify", e, "Login verification failed") },
        400,
      );
    }
  });

/**
 * TOTP setup
 */
export const totp = new Hono<AppEnv>()
  .use("*", async (c, next) => {
    const isMethodEnabled = c.get("isMethodEnabled");
    if (!isMethodEnabled("totp")) {
      return c.json({ error: "TOTP is not enabled" }, 404);
    }
    await next();
  })
  .get("/setup", async (c) => {
    const { auth } = c.var;
    try {
      const result = await auth.setupTotp();
      return c.json(result);
    } catch (error: any) {
      return c.json({ error: logAndSanitise("totp.setup", error) }, 400);
    }
  })
  .post("/enable", zValidator("json", verifyTotpSchema), async (c) => {
    const { auth } = c.var;
    const { secret, code } = c.req.valid("json");
    try {
      await auth.verifyAndEnableTotp(secret, code);
      return c.json({ message: "TOTP enabled successfully" });
    } catch (error: any) {
      return c.json({ error: logAndSanitise("totp.enable", error) }, 400);
    }
  })

  .delete("/disable", async (c) => {
    const { auth } = c.var;

    try {
      await auth.disableTotp();
      return c.json({ message: "TOTP disabled successfully" });
    } catch (error: any) {
      return c.json({ error: logAndSanitise("totp.disable", error) }, 400);
    }
  });

export const apiAuth = new Hono<AppEnv>()
  .use(
    "*",
    csrf({
      // Same-origin, plus localhost for development. Compare exactly — a
      // prefix or regex match here lets `https://evil-example.com` through
      // when ORIGIN is `https://example.com`.
      origin: (origin, c) => {
        if (origin === new URL(c.req.url).origin) return true;
        if (origin === c.env.ORIGIN) return true;
        try {
          const { hostname, protocol } = new URL(origin);
          return protocol === "http:" && (hostname === "localhost" || hostname === "127.0.0.1");
        } catch {
          return false;
        }
      },
    }),
  )
  // Per-IP throttle in front of every auth endpoint. See rate-limit.middleware.ts.
  .use("*", authRateLimit)
  .route("/passkey", passkey)
  .route("/totp", totp)
  .get("/methods", (c) => {
    const { authConfig } = c.var;

    const publicRoles = authConfig.roles.available.filter(
      (role) => !authConfig.roles.restricted.includes(role),
    );

    return c.json({
      methods: Array.from(authConfig.methods),
      requireEmailVerification: authConfig.security.requireEmailVerification,
      requirePhoneVerification: authConfig.security.requirePhoneVerification,

      roles: publicRoles,
      defaultRole: authConfig.roles.default,
    });
  })
  .post("/register", zValidator("json", registerUserSchema), async (c) => {
    const { auth } = c.var;
    const body = c.req.valid("json");

    try {
      const result = await auth.register(body);
      await auth.createSession({ id: result.user.id, roles: result.user.roles });
      return c.json(result, 201);
    } catch (error: any) {
      return c.json({ error: logAndSanitise("auth.register", error) }, 400);
    }
  })

  .post("/login", zValidator("json", loginUserSchema), async (c) => {
    const { auth } = c.var;
    const body = await c.req.valid("json");

    const isMethodEnabled = c.get("isMethodEnabled");

    try {
      let result;
      if (body.password && isMethodEnabled("password")) {
        result = await auth.loginWithPassword(body.email, body.password, body.totpCode);
      } else if (body.pin && isMethodEnabled("pin")) {
        result = await auth.loginWithPin(body.email, body.pin);
      } else if (body.totpCode && isMethodEnabled("totp")) {
        result = await auth.loginWithTotp(body.email, body.totpCode);
      } else {
        return c.json({ error: "Invalid authentication method" }, 400);
      }

      await auth.createSession(result.user);

      return c.json(result.user);
    } catch (error: any) {
      if (error.message === "TOTP_REQUIRED") {
        return c.json({ requireTotp: true }, 403);
      }
      return c.json({ error: logAndSanitise("auth.login", error, "Invalid credentials") }, 401);
    }
  })
  .get("/me", (c) => {
    const user = c.var.auth.user;
    if (!user) {
      return c.json({ error: "You are not logged in." }, 401);
    }

    const cleanUser = safeUserSchema.parse(user);
    return c.json(cleanUser);
  })
  .patch("/me", zValidator("json", updateUserProfileSchema), async (c) => {
    const user = c.var.auth.user;
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const payload = c.req.valid("json");
    const { auth } = c.var;

    try {
      await auth.updateProfile(user.id, payload);
      return c.json({ success: true, user: auth.user });
    } catch (e: any) {
      return c.json({ error: e.message }, 400);
    }
  })
  .delete("/me", async (c) => {
    const user = c.var.auth.user;
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const { auth } = c.var;

    try {
      await auth.deleteAccount(user.id);

      // Awaited, like logout: un-awaited, the cookie is cleared after the
      // response has already gone, so the browser keeps it.
      await auth.destroySession();

      return c.json({ success: true });
    } catch (e: any) {
      return c.json({ error: e.message }, 500);
    }
  })
  .post("/change-password", zValidator("json", changePasswordRequestSchema), async (c) => {
    const user = c.var.auth.user;
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const payload = c.req.valid("json");
    const { auth } = c.var;

    try {
      await auth.changePassword(user.id, payload);
      return c.json({ success: true });
    } catch (e: any) {
      return c.json({ error: e.message }, 400);
    }
  })
  // Signing in with a code texted to a confirmed mobile ("sms" in AUTH_METHODS).
  // Sending always answers the same, so the form says nothing about whose
  // number it is.
  .post("/sms/send", zValidator("json", z.object({ phone: phoneSchema })), async (c) => {
    try {
      await c.var.auth.sendSignInCode(c.req.valid("json").phone);
      return c.json({ sent: true });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.sms.send", e) }, 400);
    }
  })
  .post(
    "/sms/login",
    zValidator(
      "json",
      z.object({
        phone: phoneSchema,
        code: z.string().trim().max(10),
        totpCode: z.string().length(6).optional(),
      }),
    ),
    async (c) => {
      const { phone, code, totpCode } = c.req.valid("json");
      const { auth } = c.var;
      try {
        const { user } = await auth.loginWithSms(phone, code, totpCode);
        await auth.createSession(user);
        return c.json(user);
      } catch (e: any) {
        if (e?.message === "TOTP_REQUIRED") return c.json({ requireTotp: true }, 403);
        return c.json({ error: logAndSanitise("auth.sms.login", e, "Invalid credentials") }, 401);
      }
    },
  )
  // Confirming the signed-in user's mobile number with a texted code.
  .post("/phone/send", async (c) => {
    if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
    try {
      return c.json(await c.var.auth.sendPhoneVerification());
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.phone.send", e) }, 400);
    }
  })
  .post(
    "/phone/verify",
    zValidator("json", z.object({ code: z.string().trim().max(10) })),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      try {
        await c.var.auth.verifyPhone(c.req.valid("json").code);
        return c.json({ success: true });
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.phone.verify", e) }, 400);
      }
    },
  )
  // A first password, for an account made with a passkey.
  .post(
    "/set-password",
    zValidator("json", changePasswordRequestSchema.pick({ newPassword: true })),
    async (c) => {
      const { auth } = c.var;
      if (!auth.user) return c.json({ error: "Unauthorized" }, 401);
      try {
        await auth.setPassword(c.req.valid("json").newPassword);
        return c.json({ success: true });
      } catch (e: any) {
        return c.json({ error: e.message }, 400);
      }
    },
  )
  .post("/change-pin", zValidator("json", changePinRequestSchema), async (c) => {
    const user = c.var.auth.user;
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const payload = c.req.valid("json");
    const { auth } = c.var;

    try {
      await auth.changePin(user.id, payload);
      return c.json({ success: true });
    } catch (e: any) {
      return c.json({ error: e.message }, 400);
    }
  })

  .post("/logout", async (c) => {
    try {
      const { auth } = c.var;
      // Awaited: this now revokes the session row, and an un-awaited promise
      // can be discarded when the response is sent — leaving a "logged out"
      // user whose token still works.
      await auth.destroySession();
      return c.json({ success: true });
    } catch (e) {
      console.error("Logout error", e);
      return c.json({ error: "Failed to log out." }, 500);
    }
  })

  /**
   * Where am I signed in? One entry per device, newest use first.
   */
  .get("/sessions", async (c) => {
    const { auth } = c.var;
    if (!auth.user) return c.json({ error: "Not authenticated" }, 401);

    return c.json({ sessions: await auth.listSessions(auth.user.id) });
  })

  /**
   * End one session — the "this wasn't me" button next to a device.
   */
  .delete("/sessions/:id", async (c) => {
    const { auth } = c.var;
    if (!auth.user) return c.json({ error: "Not authenticated" }, 401);

    // Scoped by owner in the lookup, not checked afterwards: an id belonging
    // to somebody else must not be revocable, and must not be distinguishable
    // from one that does not exist.
    const owned = await auth.listSessions(auth.user.id);
    const target = owned.find((s) => s.id === c.req.param("id"));
    if (!target) return c.json({ error: "Session not found" }, 404);

    await auth.revokeSession(target.id, "revoked_by_user");

    // Revoking the one you are using is a logout, so clear the cookie too.
    if (target.current) await auth.destroySession();

    return c.json({ success: true, current: target.current });
  })

  /**
   * Sign out everywhere, keeping this device. What you reach for after losing
   * a laptop, and the reason a session list is worth having at all.
   */
  .post("/sessions/revoke-all", async (c) => {
    const { auth } = c.var;
    if (!auth.user) return c.json({ error: "Not authenticated" }, 401);

    const revoked = await auth.revokeAllSessions(auth.user.id, {
      except: auth.session?.id,
      reason: "revoked_by_user",
    });
    // Connected MCP apps hold their own tokens; "everywhere" includes them.
    await revokeAllGrants(c.env, auth.user.id);

    return c.json({ success: true, revoked });
  })
  /**
   * Auth logs (admin/security monitoring)
   */
  .get("/logs", zValidator("query", z.object({})), async (c) => {
    //zValidator("query", queryAuthLogsSchema),
    const { auth } = c.var;
    const query = c.req.valid("query");

    try {
      const logs = await auth.getAuthLogs(query);
      return c.json({ logs });
    } catch (error: any) {
      return c.json({ error: logAndSanitise("auth.profile", error) }, 400);
    }
  });
