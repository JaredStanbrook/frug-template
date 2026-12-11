// worker/middleware/guard.middleware.ts
import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types"; // Import your Hono Env types
import { flashToast, htmxRedirect } from "@server/lib/htmx-helpers";
import type { Context } from "hono";

/**
 * REQUIRE_EMAIL_VERIFICATION: signed in, but the address is not confirmed.
 * Every guard sends such a user to /verify-email, which no guard covers, so
 * the way to confirm (and to send the link again, or sign out) stays open.
 */
const mustConfirmEmail = (c: Context<AppEnv>) =>
  !!c.var.authConfig?.security?.requireEmailVerification && !c.var.auth.user?.emailVerified;

const toConfirmEmail = (c: Context<AppEnv>) =>
  c.req.header("HX-Request") ? htmxRedirect(c, "/verify-email") : c.redirect("/verify-email");

export const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const user = c.var.auth.user;

  if (!user) {
    // 1. If it's an HTMX request, we might want to trigger a client-side redirect
    if (c.req.header("HX-Request")) {
      flashToast(c, "Please sign in to continue", { type: "warning" });
      htmxRedirect(c, "/login");
      return c.text("Redirecting...", 401);
    }

    // 2. Standard browser request -> Redirect to login
    flashToast(c, "Please sign in to continue", { type: "warning" });
    return c.redirect("/login");
  }
  if (mustConfirmEmail(c)) return toConfirmEmail(c);

  await next();
});
/**
 * Ensures the user is logged in and holds at least one of the required roles.
 * Usage: .use(requireRole("admin", "editor"))
 */
export const requireRole = (...allowedRoles: string[]) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const user = c.var.auth.user;
    // 1. Authentication Check
    if (!user) {
      if (c.req.header("HX-Request")) {
        flashToast(c, "Please sign in to continue", { type: "warning" });
        htmxRedirect(c, "/login");
        return c.text("Redirecting...", 401);
      }
      flashToast(c, "Please sign in to continue", { type: "warning" });
      return c.redirect("/login");
    }
    if (mustConfirmEmail(c)) return toConfirmEmail(c);

    // 2. Authorization Check (Role)
    // We check if the user has ANY of the allowed roles
    const hasRole = user.roles.some((role) => allowedRoles.includes(role));

    if (!hasRole) {
      // It is good security practice to log this unauthorized attempt
      console.warn(
        `User ${user.id} attempted to access protected route. Required: ${allowedRoles}, Actual: ${user.roles}`,
      );
      if (c.req.header("HX-Request")) {
        flashToast(c, "You do not have permission to access this page", {
          type: "error",
        });
        htmxRedirect(c, "/login");
        return c.text("Redirecting...", 403);
      }
      flashToast(c, "You do not have permission to access this page", {
        type: "error",
      });
      return c.redirect("/login");
    }

    await next();
  });

/**
 * Ensures the user is logged in and holds a specific permission.
 * This is often better than checking roles directly.
 * Usage: .use(requirePermission("users.delete"))
 */
export const requirePermission = (requiredPermission: string) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const user = c.var.auth.user;

    // 1. Authentication Check
    if (!user) {
      if (c.req.header("HX-Request")) {
        flashToast(c, "Please sign in to continue", { type: "warning" });
        htmxRedirect(c, "/login");
        return c.text("Redirecting...", 401);
      }
      flashToast(c, "Please sign in to continue", { type: "warning" });
      return c.redirect("/login");
    }
    if (mustConfirmEmail(c)) return toConfirmEmail(c);

    // 2. Authorization Check (Permission)
    // Your SafeUser object already has the flat array of permissions calculated
    if (!user.permissions.includes(requiredPermission)) {
      if (c.req.header("HX-Request")) {
        flashToast(c, "You do not have permission to access this page", {
          type: "error",
        });
        htmxRedirect(c, "/login");
        return c.text("Redirecting...", 403);
      }
      flashToast(c, "You do not have permission to access this page", {
        type: "error",
      });
      return c.redirect("/login");
    }

    await next();
  });

/**
 * Changing how an account signs in: only within REAUTH_WINDOW of signing in or
 * of proving it's them again (POST /api/auth/reauth). Otherwise 403 with the
 * ways this account can do that, which the client's `withReauth` asks for and
 * then retries. JSON APIs only.
 */
export const requireRecentAuth = createMiddleware<AppEnv>(async (c, next) => {
  const { auth } = c.var;
  if (!auth.user) return c.json({ error: "Unauthorized" }, 401);
  if (!auth.recentlyVerified()) {
    return c.json(
      {
        error: "Confirm it's you to change this.",
        requireReauth: true as const,
        methods: await auth.reauthMethods(),
      },
      403,
    );
  }
  await next();
});
