import { Hono } from "hono";
import type { AppEnv } from "@server/types";
import { requireUser } from "@server/middleware/guard.middleware";
import { htmxResponse } from "@server/lib/htmx-helpers";
import { ExamplePage } from "../views/ExamplePage";

export const exampleRoutes = new Hono<AppEnv>()
  // Public (kit.json "public"): reachable through the access gate, no sign-in.
  .post("/hook", (c) => c.json({ ok: true }))
  .get("/", requireUser, (c) =>
    htmxResponse(c, "Example", <ExamplePage email={c.var.auth.user!.email ?? ""} />),
  );
