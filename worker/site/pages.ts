import type { ShotPage } from "../../scripts/lib/shot-pages";
import type { SitemapEntry } from "../core/lib/seo";

export const siteSitemap: SitemapEntry[] = [];
export const sitePages: ShotPage[] = [
  // frugal:example:start
  { route: "/notes", role: "user" },
  { route: "/notes/new", role: "user", phone: true },
  { route: "/notes/:id/edit", role: "user", dark: true },
  // frugal:example:end
  // Include every mounted page GET.
];
export const fixtureKeys: Record<string, string> = {
  // frugal:example:start
  "/notes/:id/edit": "SHOTS_NOTE_ID",
  // frugal:example:end
  // Map dynamic routes to fixture environment keys.
};
