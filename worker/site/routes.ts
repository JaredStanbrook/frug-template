import { Hono } from "hono";
import type { AppEnv } from "@server/types";
// frugal:example:start
import { notesRoute } from "../features/notes/routes";
// frugal:example:end

export const adminRoutes = new Hono<AppEnv>();
export const siteRoutes = new Hono<AppEnv>();
// frugal:example:start
siteRoutes.route("/notes", notesRoute);
siteRoutes.get("/examples/:site?", async (c) => {
  if (!import.meta.env.DEV) return c.notFound();
  const { renderExample } = await import("../../examples/routes");
  return renderExample(c);
});
// frugal:example:end
