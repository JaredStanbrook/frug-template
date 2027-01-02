import { html } from "hono/html";
import { Hono } from "hono";

import { requireSameOriginWrite } from "./middleware/browser-write.middleware";
import { globalRenderer } from "./middleware/renderer.middleware.tsx";
import { requireUser, requireRole } from "./middleware/guard.middleware.ts";

import { ProfilePage } from "./views/pages/Profile";
import type { SafeUser } from "./schema/auth.schema.ts";

import { apiAuth } from "./routes/api/auth";
import { analyticsApi } from "./routes/api/analytics";
import { webAuth } from "./routes/web/auth";
import { logsRoute } from "./routes/admin/logs";
import { analyticsAdminRoute } from "./routes/admin/analytics";
import { accessAdminRoute } from "./routes/admin/access.tsx";
import { accessRoute } from "./routes/access.tsx";
import { guestRoute } from "./routes/guest.tsx";
import { textFlowsAvailable } from "./services/sms.service";
import { emailFlowsAvailable } from "./services/email.service";
import { cookiesRoute } from "./routes/cookies";
import { accessGate } from "./middleware/access-gate.middleware.ts";
import { adminRoutes, siteRoutes } from "../site/routes";
import { routing } from "../site/router";
import { profileSections } from "../site/profile";
import { isGateEnabled } from "./services/access-gate.service";
import { seoRoute } from "./routes/seo";
import devRouter from "./routes/dev.tsx";
import { authorizeRoutes, mcpProtocolRoutes } from "./mcp/routes.tsx";
import { listConnectedApps } from "./mcp/oauth";
import { kits } from "./kits";

import type { AppEnv } from "./types";

// ==========================================
// 1. ADMIN SUB-APP (RBAC protected)
// ==========================================
const admin = new Hono<AppEnv>();
const { invitationAnalytics } = routing;
if (invitationAnalytics) {
  for (const route of adminRoutes.routes) {
    if (/^\/(analytics|traffic)(\/|$)/.test(route.path))
      throw new Error("Admin route collision: " + route.path);
  }
  // Only this exact GET can use a live invitation. All other routes require admin.
  admin.get("/analytics", async (c) => {
    const user = c.var.auth.user;
    if (user?.roles.includes("admin")) return invitationAnalytics(c, user.id);
    const owner = c.var.accessGranted && c.var.accessLink?.createdBy;
    if (!owner) return c.redirect(c.var.accessGranted ? "/gone" : "/login");
    return invitationAnalytics(c, owner);
  });
}
admin.use("*", async (c, next) => {
  const path = c.req.path;
  if ((path === "/admin/access" || path.startsWith("/admin/access/")) && !isGateEnabled(c.env))
    return c.notFound();
  await next();
});
admin.use("*", requireRole("admin"));
admin.route("/logs", logsRoute);
admin.route(invitationAnalytics ? "/traffic" : "/analytics", analyticsAdminRoute);
admin.route("/access", accessAdminRoute);
admin.route("/", adminRoutes);

// ==========================================
// 2. MAIN APP
// ==========================================
const app = new Hono<AppEnv>()
  .use("*", async (c, next) => {
    if (routing.gateSettings) c.env = { ...c.env, ...routing.gateSettings(c.env) };
    await next();
  })
  // robots.txt and sitemap.xml. Before the renderer, since neither is HTML.
  .route("/", seoRoute)

  // Database inspector. Dev-only — see routes/dev.tsx.
  .route("/dev", devRouter)

  // MCP: /mcp, OAuth discovery, registration and tokens. Machine endpoints,
  // so before the renderer and the access gate. See worker/core/mcp/.
  .route("/", mcpProtocolRoutes)

  .use("*", (c, next) => {
    // Public kit webhooks can authenticate machine requests independently.
    const machineHook =
      !c.var.auth.user &&
      (routing.strictBrowserWrites
        ? c.req.method === "POST" &&
          routing.machinePostPaths?.includes(c.req.path) &&
          kits.publicPaths.includes(c.req.path) &&
          !c.req.raw.headers.has("Sec-Fetch-Mode") &&
          !c.req.raw.headers.has("Referer") &&
          !c.req.raw.headers.has("Origin") &&
          !c.req.raw.headers.has("Cookie") &&
          !c.req.raw.headers.has("Sec-Fetch-Site")
        : !c.req.header("Cookie") &&
          !c.req.header("Origin") &&
          !c.req.header("Sec-Fetch-Site") &&
          kits.publicPaths.some(
            (path) => c.req.path === path || c.req.path.startsWith(`${path}/`),
          ));
    return machineHook ? next() : requireSameOriginWrite(c, next);
  })

  // Global renderer (wraps SSR responses in Layout).
  .use("*", globalRenderer)

  // ACCESS_GATE: off by default. When on, every route below needs an
  // invitation link or an admin session, except the few the middleware lists
  // as open (sign-in, the link itself, /gone). See access-gate.middleware.ts.
  .use("*", accessGate)

  // Invitation links (/a/:token) and the page the gate sends everyone else to.
  .route("/", accessRoute)

  // The cookie policy, and where the banner saves a visitor's choice.
  .route("/", cookiesRoute)

  .route("/admin", admin)

  // MCP sign-in and consent (two factors required). See worker/core/mcp/routes.tsx.
  .route("/", authorizeRoutes)

  // A standalone kit can supply the public account flow. Template admins use
  // the explicit sign-in URL and keep their existing account and profile.
  .get("/", (c, next) => {
    const kit = kits.primaryAccountKit;
    return kit ? c.redirect(kit.manifest.routePrefix) : next();
  })
  .get("/login", (c, next) => {
    const kit = kits.primaryAccountKit;
    return kit && !kit.usesHostAuth && c.req.query("account") !== "admin"
      ? c.redirect(kit.manifest.routePrefix)
      : next();
  })
  .get("/register", (c, next) => {
    const registration = kits.primaryAccountKit?.accountRegistration;
    return registration && !kits.primaryAccountKit?.usesHostAuth
      ? c.redirect(registration)
      : next();
  })
  .get("/profile", (c, next) => {
    const kit = kits.primaryAccountKit;
    return kit && !c.var.auth.user ? c.redirect(kit.manifest.routePrefix) : next();
  })

  // Public pages: home, login, register, logout.
  .route("/", webAuth)

  // Guests' links back in, and guest to account (GUESTS_ENABLED; 404 when off).
  .route("/m", guestRoute)
  .route("/", siteRoutes)

  // Installed starter kits (kits/index.ts), each under its own prefix. Behind
  // the renderer and the access gate like any page; paths a kit lists as
  // `public` are opened by the gate itself. See worker/core/kits.ts.
  .route("/", kits.router)

  // Any signed-in user can view their own profile.
  .get("/profile", requireUser, async (c) => {
    const { auth } = c.var;

    // requireUser guarantees auth.user exists.
    const user = auth.user as SafeUser;
    const props = {
      user,
      config: c.var.authConfig,
      apps: await listConnectedApps(c.env, user.id),
      signIn: await auth.signInMethods(user.id),
      texting: textFlowsAvailable(c.env),
      locale: c.var.app.locale,
      sections: await Promise.all(
        [...profileSections, ...kits.kits.map((kit) => kit.profileSection?.bind(kit))].map(
          async (load) => {
            try {
              const section = await load?.(c.var.db, user);
              // Render inside the boundary too, since JSX evaluation can fail lazily.
              return section && { title: section.title, content: await html`${section.content}` };
            } catch {
              console.error("Profile section unavailable");
              return null;
            }
          },
        ),
      ),
      smsCallingCode: c.env.SMS_COUNTRY_CODE,
      emailing: emailFlowsAvailable(c.env),
      securityKeys: await auth.securityKeys(user.id),
      trustedDevices: await auth.trustedDevices(user.id),
    };
    return c.render(<ProfilePage {...props} />, {
      title: "Profile",
    });
  })

  // ==========================================
  // 3. JSON API
  // ==========================================
  .route("/api/auth", apiAuth)
  .route("/api/analytics", analyticsApi);

if (routing.fallbackRoutes) app.route("/", routing.fallbackRoutes);

export type AppType = typeof app;
export default app;
