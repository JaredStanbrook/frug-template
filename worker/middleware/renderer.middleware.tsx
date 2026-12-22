import { jsxRenderer } from "hono/jsx-renderer";
import { kits } from "../kits";
import { Layout } from "../views/Layout";
import { offeredCategories } from "../config/cookies.config";
import { readConsent } from "../lib/consent";
import { resolveMeta, type PageMeta } from "../lib/seo";
import { assetVersion } from "../lib/asset-version";
import { isGateEnabled, isGatedPath } from "../services/access-gate.service";

declare module "hono" {
  interface ContextRenderer {
    /**
     * `c.render(view, { title: "Notes" })` at minimum. Anything else in
     * `PageMeta` — description, image, noindex, canonical — overrides the
     * default resolved from the request and the site config.
     */
    (content: string | Promise<string>, props: PageMeta): Response;
  }
}

/**
 * Wraps every SSR response in the site Layout.
 *
 * Anything the shell needs on every page (the signed-in user, site branding,
 * the page's metadata) is gathered here once rather than threaded through each
 * route.
 */
export const globalRenderer = jsxRenderer(
  async ({ children, ...pageMeta }, c) => {
    const app = c.var.app;
    const user = c.var.auth?.user || null;
    const meta = resolveMeta(pageMeta as PageMeta, app, new URL(c.req.url));
    const accountKit = kits.accountKits.find((kit) => kit.manifest.name === c.var.kit);
    const accountHome = accountKit?.manifest.routePrefix;
    if (accountKit && !accountKit.usesHostAuth) meta.bare = true;
    // A visitor the access gate has not let in (on /gone, /login, /register)
    // gets no nav and no tagline or share image in the head: each would
    // describe the site being kept private. Only on gated paths: with
    // ACCESS_GATE_PATHS set, the rest of the site is public and looks it.
    // /gone is always treated as gated, being the gate's own page.
    const gated = isGatedPath(c.env, c.req.path) || c.req.path === "/gone";
    if (gated && isGateEnabled(c.env) && !c.var.accessGranted && !user?.roles.includes("admin")) {
      meta.bare = true;
      meta.description = "This site is not open to the public yet.";
      meta.image = undefined;
      meta.jsonLd = [];
    }

    const kitNavigation =
      user && !meta.bare && !meta.standalone ? await kits.navigationFor(c.var.db, user) : undefined;
    return (
      <Layout
        meta={meta}
        accountHome={accountHome}
        kitNavigation={kitNavigation}
        accessGateEnabled={isGateEnabled(c.env)}
        app={app}
        user={user}
        currentPath={c.req.path}
        kit={c.var.kit}
        assetVersion={assetVersion(c)}
        cookies={{ offered: offeredCategories(c.env), consent: readConsent(c) }}
      >
        {children}
      </Layout>
    );
  },
  // Layout emits its own doctype. jsxRenderer prepends one unless told not to,
  // which otherwise puts two at the top of every page.
  { docType: false },
);
