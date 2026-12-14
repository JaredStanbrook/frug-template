import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types";
import { getSettings } from "../services/settings.service";

/**
 * Puts the admin's site settings in `c.var.settings`, and lets a name or
 * tagline set there override APP_NAME and APP_TAGLINE everywhere the site
 * names itself (title, nav, footer, share tags).
 */
export const siteSettings = createMiddleware<AppEnv>(async (c, next) => {
  const settings = await getSettings(c.var.db);
  c.set("settings", settings);
  if (c.var.app && (settings.siteName || settings.tagline)) {
    c.set("app", {
      ...c.var.app,
      name: settings.siteName || c.var.app.name,
      tagline: settings.tagline || c.var.app.tagline,
    });
  }
  await next();
});
