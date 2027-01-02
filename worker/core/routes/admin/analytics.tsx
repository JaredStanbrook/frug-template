// worker/core/routes/admin/analytics.tsx — /admin/analytics, admins only (app.tsx).

import { Hono } from "hono";

import type { AppEnv } from "@server/types";
import { offeredCategories } from "@server/config/cookies.config";
import { report, journeyDetails, RANGES } from "@server/services/analytics.service";
import { AnalyticsPage, UserJourneyPage } from "../../../site/presentation";

export const analyticsAdminRoute = new Hono<AppEnv>();

analyticsAdminRoute.get("/", async (c) => {
  const asked = Number(c.req.query("days"));
  const days = (RANGES as readonly number[]).includes(asked) ? asked : 30;
  // Full pages: links into them are boosted, and a fragment would lose the nav.
  return c.render(
    <AnalyticsPage
      report={await report(c, days)}
      app={c.var.app}
      consentOn={offeredCategories(c.env).includes("performance")}
    />,
    { title: "Analytics", noindex: true },
  );
});

analyticsAdminRoute.get("/users/:id", async (c) => {
  const id = c.req.param("id");
  const details = await journeyDetails(c, id);
  if (!details) return c.notFound();
  return c.render(<UserJourneyPage {...details} app={c.var.app} />, {
    title: "Analytics",
    noindex: true,
  });
});
