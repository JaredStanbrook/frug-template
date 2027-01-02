import { LogsPage, logsTitle } from "../../../site/presentation";
import { Hono } from "hono";
import { recentLogs } from "../../services/admin-logs.service";
import type { AppEnv } from "@server/types";
import { requireRole } from "@server/middleware/guard.middleware";
import { htmxResponse } from "@server/lib/htmx-helpers";

export const logsRoute = new Hono<AppEnv>();

logsRoute.use("*", requireRole("admin"));

logsRoute.get("/", async (c) => {
  const logs = await recentLogs(c.var.db, c.var.auth.user!);
  return htmxResponse(c, logsTitle, <LogsPage logs={logs} />);
});
