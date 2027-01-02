import { LogsPage, logsTitle } from "../../../site/presentation";
import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { authLogs, users } from "@server/schema/auth.schema";
import type { AppEnv } from "@server/types";
import { requireRole } from "@server/middleware/guard.middleware";
import { htmxResponse } from "@server/lib/htmx-helpers";

export const logsRoute = new Hono<AppEnv>();

logsRoute.use("*", requireRole("admin"));

logsRoute.get("/", async (c) => {
  const logs = await c.var.db
    .select({
      log: authLogs,
      user: { displayName: users.displayName, email: users.email },
    })
    .from(authLogs)
    .leftJoin(users, eq(authLogs.userId, users.id))
    .orderBy(desc(authLogs.createdAt))
    .limit(200);
  return htmxResponse(c, logsTitle, <LogsPage logs={logs} />);
});
