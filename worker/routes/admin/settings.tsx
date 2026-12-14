import { Hono } from "hono";

import type { AppEnv } from "@server/types";
import { AccessControl } from "@server/services/access.service";
import { saveSettings } from "@server/services/settings.service";
import { BOOLEAN_SETTINGS, defaultSettings } from "@server/schema/settings.schema";
import { flashToast } from "@server/lib/htmx-helpers";
import { SettingsPage } from "@views/admin/Settings";

/** Site name and bubble behaviour. Mounted under the admin sub-app. */
export const settingsAdminRoute = new Hono<AppEnv>();

const access = new AccessControl();

settingsAdminRoute.get("/", (c) => {
  access.authorize(c.var.auth.user!, "settings", "read");
  return c.render(
    <SettingsPage settings={c.var.settings ?? defaultSettings()} defaults={defaultSettings()} />,
    { title: "Settings" },
  );
});

settingsAdminRoute.post("/", async (c) => {
  access.authorize(c.var.auth.user!, "settings", "update");
  const form = await c.req.parseBody();
  // An unticked checkbox sends nothing, which means "off", not "default".
  const input: Record<string, unknown> = { ...form };
  for (const key of BOOLEAN_SETTINGS) input[key] = form[key] === "on";
  // Out-of-range numbers are clamped and junk falls back, so this never fails.
  await saveSettings(c.var.db, input);
  flashToast(c, "Settings saved", { description: "Every page uses them from now on." });
  return c.redirect("/admin/settings");
});

settingsAdminRoute.post("/reset", async (c) => {
  access.authorize(c.var.auth.user!, "settings", "update");
  await saveSettings(c.var.db, {});
  flashToast(c, "Back to the defaults");
  return c.redirect("/admin/settings");
});
