import { createMiddleware } from "hono/factory";
import type { Context } from "hono";
import type { AppEnv } from "../types";
import type { SafeUser } from "../schema/auth.schema";
import { flashToast, htmxRedirect, isHtmxRequest } from "@server/lib/htmx-helpers";

const toLogin = (c: Context<AppEnv>, status: 401 | 403) => {
  if (status === 401) {
    flashToast(c, "Please sign in to continue", { type: "warning" });
  } else {
    flashToast(c, "You do not have permission to access this page", { type: "error" });
  }

  if (!isHtmxRequest(c)) return c.redirect("/login");
  c.header("HX-Redirect", "/login");
  return c.text("Redirecting...", status);
};

const pageGuard = (allows?: (user: SafeUser) => boolean) =>
  createMiddleware<AppEnv>(async (c, next) => {
    const user = c.var.auth.user;
    if (!user) return toLogin(c, 401);

    // Keep /verify-email outside these guards so confirmation remains reachable.
    if (c.var.authConfig?.security?.requireEmailVerification && !user.emailVerified) {
      return isHtmxRequest(c) ? htmxRedirect(c, "/verify-email") : c.redirect("/verify-email");
    }

    if (allows && !allows(user)) return toLogin(c, 403);
    await next();
  });

export const requireUser = pageGuard();

/** Allow any one of the listed roles. */
export const requireRole = (...allowedRoles: string[]) =>
  pageGuard((user) => {
    if (user.roles.some((role) => allowedRoles.includes(role))) return true;
    console.warn(
      `User ${user.id} attempted to access protected route. Required: ${allowedRoles}, Actual: ${user.roles}`,
    );
    return false;
  });

export const requirePermission = (requiredPermission: string) =>
  pageGuard((user) => user.permissions.includes(requiredPermission));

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
