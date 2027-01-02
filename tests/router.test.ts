import { it, vi, expect } from "vitest";
import { Hono } from "hono";
vi.mock("../worker/site/router", () => ({
  routing: { invitationAnalytics: () => new Response("private") },
}));
vi.mock("../worker/site/routes", () => ({
  adminRoutes: new Hono().get("/analytics", (c) => c.text("collision")),
  siteRoutes: new Hono(),
}));
it("rejects an admin route that would be hidden by invitation analytics", async () => {
  await expect(import("../worker/core/app")).rejects.toThrow(/collision.*analytics/i);
});
