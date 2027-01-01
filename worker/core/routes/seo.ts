import { siteSitemap } from "../../site/pages";
import { Hono } from "hono";

import type { AppEnv } from "@server/types";
import { robotsTxt, sitemapXml, type SitemapEntry } from "@server/lib/seo";
import { gatesWholeSite } from "@server/services/access-gate.service";

export const seoRoute = new Hono<AppEnv>();

const STATIC_ROUTES: SitemapEntry[] = [
  { loc: "/", changefreq: "weekly", priority: 1.0 },
  { loc: "/cookies", changefreq: "yearly", priority: 0.1 },
];

seoRoute.get("/robots.txt", (c) =>
  // A locked site gets the same "disallow everything, no sitemap" answer as
  // staging: nothing behind the access gate should be crawled or listed.
  c.text(robotsTxt(c.var.app, gatesWholeSite(c.env) ? "locked" : c.env.ENVIRONMENT), 200, {
    // Crawlers re-fetch this often; a day of caching is plenty and keeps the
    // Worker off the critical path for something that rarely changes.
    "Cache-Control": "public, max-age=86400",
  }),
);

seoRoute.get("/sitemap.xml", async (c) => {
  // Listing the pages would hand out their names while the site is locked.
  if (gatesWholeSite(c.env)) return c.notFound();

  const entries: SitemapEntry[] = [...STATIC_ROUTES, ...siteSitemap];

  return c.body(sitemapXml(entries, c.var.app), 200, {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  });
});
