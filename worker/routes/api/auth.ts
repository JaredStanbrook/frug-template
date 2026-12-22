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
import type { Context } from "hono";
import { SecondFactorRequired } from "@server/services/auth.service";
import { logAndSanitise } from "@server/lib/errors";
import { authRateLimit } from "@server/middleware/rate-limit.middleware";
import { kits } from "@server/kits";
import { requireRecentAuth } from "@server/middleware/guard.middleware";
import { revokeAllGrants } from "@server/mcp/oauth";

/**
 * A sign-in that needs its second step: 403 with the ways it can take.
 * `requireTotp` is kept for clients written before the other ways existed,
 * which answer it by sending the password again with `totpCode`.
 */
const secondStep = (c: Context<AppEnv>, e: unknown) =>
  e instanceof SecondFactorRequired
    ? c.json(
        {
          requireSecondFactor: true as const,
          requireTotp: e.factors.includes("totp"),
          factors: e.factors,
        },
        403,
      )
    : null;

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
  .post("/add/options", requireRecentAuth, async (c) => {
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
    requireRecentAuth,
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
      const held = secondStep(c, e);
      if (held) return held;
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
  .post("/enable", requireRecentAuth, zValidator("json", verifyTotpSchema), async (c) => {
    const { auth } = c.var;
    const { secret, code } = c.req.valid("json");
    try {
      await auth.verifyAndEnableTotp(secret, code);
      return c.json({ message: "TOTP enabled successfully" });
    } catch (error: any) {
      return c.json({ error: logAndSanitise("totp.enable", error) }, 400);
    }
  })

  .delete("/disable", requireRecentAuth, async (c) => {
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
      secondFactors: Array.from(authConfig.secondFactors),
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
      // An authenticator code is extra security after one of these, never a
      // way in on its own.
      if (body.password && isMethodEnabled("password")) {
        result = await auth.loginWithPassword(body.email, body.password, body.totpCode);
      } else if (body.pin && isMethodEnabled("pin")) {
        result = await auth.loginWithPin(body.email, body.pin);
      } else {
        return c.json({ error: "Invalid authentication method" }, 400);
      }

      await auth.createSession(result.user);

      return c.json(result.user);
    } catch (error: any) {
      const held = secondStep(c, error);
      if (held) return held;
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
    // The mobile is a way in (texted codes): changing it is changing how the
    // account signs in. A display name is not.
    if (payload.phoneNumber !== undefined && payload.phoneNumber !== user.phoneNumber) {
      const blocked = await requireRecentAuth(c, async () => {});
      if (blocked) return blocked;
    }

    try {
      await auth.updateProfile(user.id, payload);
      return c.json({ success: true, user: auth.user });
    } catch (e: any) {
      return c.json({ error: e.message }, 400);
    }
  })
  .delete("/me", requireRecentAuth, async (c) => {
    const user = c.var.auth.user;
    if (!user) return c.json({ error: "Unauthorized" }, 401);

    const { auth } = c.var;

    try {
      for (const kit of kits.kits) {
        const reason = await kit.beforeAccountDeletion?.(c.var.db, user.id);
        if (reason) return c.json({ error: reason }, 409);
      }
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
  // Proving it's them again, before changing sign-in settings (requireRecentAuth).
  .post(
    "/reauth/send",
    zValidator("json", z.object({ via: z.enum(["email", "sms"]) })),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      try {
        return c.json(await c.var.auth.sendReauthCode(c.req.valid("json").via));
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.reauth.send", e) }, 400);
      }
    },
  )
  .post("/reauth/options", async (c) => {
    if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
    try {
      const { options, challengeId } = await c.var.auth.reauthOptions();
      return c.json({ ...options, challengeId });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.reauth.options", e) }, 400);
    }
  })
  .post(
    "/reauth",
    zValidator(
      "json",
      z.object({
        method: z.enum(["password", "passkey", "totp", "email", "sms"]),
        password: z.string().max(200).optional(),
        code: z.string().trim().max(10).optional(),
        response: z.any().optional(),
        challengeId: z.string().optional(),
      }),
    ),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      const { method, ...proof } = c.req.valid("json");
      try {
        return c.json(await c.var.auth.reauthenticate(method, proof));
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.reauth", e, "That didn't match.") }, 401);
      }
    },
  )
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
        const held = secondStep(c, e);
        if (held) return held;
        return c.json({ error: logAndSanitise("auth.sms.login", e, "Invalid credentials") }, 401);
      }
    },
  )
  // Signing in with an emailed code ("email" in AUTH_METHODS). Sending always
  // answers the same, so the form says nothing about which addresses have
  // accounts.
  .post("/email-code/send", zValidator("json", z.object({ email: z.email() })), async (c) => {
    try {
      await c.var.auth.sendEmailSignInCode(c.req.valid("json").email);
      return c.json({ sent: true });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.email.send", e) }, 400);
    }
  })
  .post(
    "/email-code/login",
    zValidator(
      "json",
      z.object({
        email: z.email(),
        code: z.string().trim().max(10),
        totpCode: z.string().length(6).optional(),
      }),
    ),
    async (c) => {
      const { email, code, totpCode } = c.req.valid("json");
      const { auth } = c.var;
      try {
        const { user } = await auth.loginWithEmailCode(email, code, totpCode);
        await auth.createSession(user);
        return c.json(user);
      } catch (e) {
        const held = secondStep(c, e);
        if (held) return held;
        return c.json({ error: logAndSanitise("auth.email.login", e, "Invalid credentials") }, 401);
      }
    },
  )
  // The second step of a held sign-in (an httpOnly cookie names it).
  .post("/2fa/sms/send", async (c) => {
    try {
      return c.json(await c.var.auth.sendSecondFactorSms());
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.2fa.sms", e) }, 400);
    }
  })
  .post("/2fa/key/options", async (c) => {
    try {
      const { options, challengeId } = await c.var.auth.securityKeyStepOptions();
      return c.json({ ...options, challengeId });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.2fa.key", e) }, 400);
    }
  })
  .post(
    "/2fa/verify",
    zValidator(
      "json",
      z.object({
        factor: z.enum(["totp", "sms", "security_key"]),
        code: z.string().trim().max(10).optional(),
        response: z.any().optional(),
        challengeId: z.string().optional(),
        remember: z.boolean().optional(),
      }),
    ),
    async (c) => {
      const { factor, remember, ...proof } = c.req.valid("json");
      const { auth } = c.var;
      try {
        const { user } = await auth.verifySecondFactor(factor, proof, remember);
        await auth.createSession(user);
        return c.json(user);
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.2fa.verify", e, "Invalid credentials") }, 401);
      }
    },
  )
  // Additional security on the profile: security keys, a texted second step,
  // and the devices that skip it.
  .post("/security-keys/options", requireRecentAuth, async (c) => {
    if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
    try {
      const { options, challengeId } = await c.var.auth.generatePasskeyAddOptions("security_key");
      return c.json({ ...options, challengeId });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.key.options", e) }, 400);
    }
  })
  .post(
    "/security-keys/verify",
    requireRecentAuth,
    zValidator("json", registerPasskeyVerifySchema.pick({ response: true, challengeId: true })),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      const { response, challengeId } = c.req.valid("json");
      try {
        await c.var.auth.verifyPasskeyAdd(response as any, challengeId, "security_key");
        return c.json({ success: true });
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.key.verify", e) }, 400);
      }
    },
  )
  .delete("/security-keys/:id", requireRecentAuth, async (c) => {
    if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
    try {
      await c.var.auth.removeSecurityKey(c.req.param("id"));
      return c.json({ success: true });
    } catch (e) {
      return c.json({ error: logAndSanitise("auth.key.remove", e) }, 400);
    }
  })
  .post(
    "/sms-2fa",
    requireRecentAuth,
    zValidator("json", z.object({ enabled: z.boolean() })),
    async (c) => {
      if (!c.var.auth.user) return c.json({ error: "Unauthorized" }, 401);
      try {
        await c.var.auth.setSms2fa(c.req.valid("json").enabled);
        return c.json({ success: true });
      } catch (e) {
        return c.json({ error: logAndSanitise("auth.sms2fa", e) }, 400);
      }
    },
  )
  .delete("/devices/trusted/:id?", async (c) => {
    const { auth } = c.var;
    if (!auth.user) return c.json({ error: "Unauthorized" }, 401);
    const forgotten = await auth.forgetTrustedDevices(auth.user.id, c.req.param("id"));
    return c.json({ success: true, forgotten });
  })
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
    requireRecentAuth,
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
