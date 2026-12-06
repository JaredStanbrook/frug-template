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
      user: users,
    })
    .from(authLogs)
    .leftJoin(users, eq(authLogs.userId, users.id))
    .orderBy(desc(authLogs.createdAt))
    .limit(200);

  const formatMetadata = (value: unknown) => {
    if (!value) return "—";
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  };

  // "login_failed" -> "Login failed".
  const sentence = (event: string) => {
    const words = event.replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  };

  const rows = logs.map(({ log, user }) => ({
    createdAt: log.createdAt,
    badge: (
      <span class="inline-flex items-center rounded-md bg-secondary px-2 py-1 text-xs font-medium text-secondary-content">
        {sentence(log.event)}
      </span>
    ),
    // The name when there is one; the email shows on its own line only then.
    who: user?.displayName || user?.email || log.userId || "System",
    email: user?.displayName ? user.email : null,
    method: log.method || "—",
    ip: log.ipAddress || "—",
    metadata: log.metadata ? formatMetadata(log.metadata) : "",
  }));

  return htmxResponse(
    c,
    "System logs",
    <div class="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <div class="space-y-2">
        <h1 class="text-4xl">System logs</h1>
        <p class="text-base-content/70">
          Authentication audit trail from <code>auth_logs</code>.
        </p>
      </div>

      {logs.length === 0 ? (
        <p class="rounded-lg border bg-base-100 p-12 text-center text-base-content/70">
          No auth logs found.
        </p>
      ) : (
        <>
          {/* Phone: one block per event. Six columns do not fit 390px, and a
              table that scrolls sideways hides most of itself. */}
          <ul class="divide-y rounded-lg border bg-base-100 md:hidden">
            {rows.map((row) => (
              <li class="space-y-2 p-4">
                <div class="flex items-center justify-between gap-3">
                  {row.badge}
                  <span class="text-sm text-base-content/70">{row.createdAt}</span>
                </div>
                <div class="min-w-0">
                  <p class="truncate font-medium">{row.who}</p>
                  {row.email ? (
                    <p class="truncate text-sm text-base-content/70">{row.email}</p>
                  ) : null}
                </div>
                <p class="text-sm text-base-content/70">
                  {row.method} · {row.ip}
                </p>
                {row.metadata ? (
                  <pre class="overflow-auto rounded-md bg-base-300 p-3 text-xs whitespace-pre-wrap break-words text-base-content/70">
                    {row.metadata}
                  </pre>
                ) : null}
              </li>
            ))}
          </ul>

          <div class="hidden overflow-auto rounded-lg border bg-base-100 shadow-sm md:block">
            <table class="w-full text-sm">
              <thead class="border-b bg-base-300/40 text-left">
                <tr>
                  {["Created", "Event", "User", "Method", "IP", "Metadata"].map((name) => (
                    <th class="h-12 px-4 align-middle font-medium text-base-content/70">{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody class="[&_tr:last-child]:border-0">
                {rows.map((row) => (
                  <tr class="border-b align-top">
                    <td class="p-4 whitespace-nowrap text-base-content/70">{row.createdAt}</td>
                    <td class="p-4">{row.badge}</td>
                    <td class="p-4">
                      <p class="font-medium">{row.who}</p>
                      {row.email ? <p class="text-xs text-base-content/70">{row.email}</p> : null}
                    </td>
                    <td class="p-4 text-base-content/70">{row.method}</td>
                    <td class="p-4 text-base-content/70">{row.ip}</td>
                    <td class="p-4">
                      {row.metadata ? (
                        <pre class="max-w-md overflow-auto rounded-md bg-base-300 p-3 text-xs whitespace-pre-wrap break-words text-base-content/70">
                          {row.metadata}
                        </pre>
                      ) : (
                        <span class="text-base-content/70">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>,
  );
});
