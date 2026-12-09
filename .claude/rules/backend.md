---
paths:
  - "worker/routes/**"
  - "worker/services/**"
  - "worker/schema/**"
  - "worker/middleware/**"
  - "worker/config/**"
  - "worker/lib/**"
  - "worker/mcp/**"
  - "worker/app.tsx"
  - "worker/index.ts"
  - "drizzle/**"
  - "wrangler.jsonc"
  - "tests/**"
---

# Server rules

Scoped to server files so they stay out of `/design` Stage 1, which works in
`_sandbox/` and never touches these paths. Full detail: the frugal skill's
`references/backend.md`.

- **Routes.** One Hono router per feature in `worker/routes/`, mounted in
  `worker/app.tsx` (order matters: `seoRoute` and `/dev` before
  `globalRenderer`; admin routers on the `admin` sub-app). Answer with
  `htmxResponse()`: the fragment for `HX-Request`, the page otherwise.
- **Guards decide reachability.** `requireUser`, `requireRole`,
  `requirePermission` on the router or route. Guards answer HTMX with
  `HX-Redirect`, plain requests with a 302.
- **`AccessControl.authorize(user, resource, action, ownerId?)` decides per
  row.** Admin bypasses; a `.any` permission crosses owners. A new resource
  joins the `Resource` union in `worker/services/access.service.ts`.
- **Scope by owner in the `where` clause**, never only in a check after the
  load. Soft-delete with `deletedAt`, filter with `isNull`, and use
  `.returning()` so a write that matched nothing is reported, not swapped.
- **Schema.** Drizzle tables in `worker/schema/`, Zod validators derived with
  `drizzle-zod`. Import `zValidator` from `@server/lib/validator`. After any
  change to `worker/schema/` or `wrangler.jsonc`, run `npm run gen`; never
  hand-edit `drizzle/`.
- **D1.** `db.batch()` only for single-table selects (joined batches read back
  by column name and land values in the wrong fields); joins go through
  `Promise.all`.
- **Auth.** Never return a raw `users` row (`Auth.toSafeUser()`). Await
  anything that revokes a session. Roles and permissions come from D1 on every
  request, and are data in `wrangler.jsonc` vars, not code.
- **MCP tools** (`worker/mcp/tools/`): schemas derived from the feature's
  drizzle-zod schemas, queries from its service (shared with the route),
  `scope` `<feature>:read` or `:write`, `permission` from
  `PERMISSIONS_AVAILABLE`, `AccessControl.authorize()` in `run`, registered
  in `TOOLS`, tested in `tests/mcp.test.ts`. Full checklist: the frugal
  skill, "MCP tools".
- **Money** is integer cents; dates are ISO strings; `JWT_EXPIRY` is seconds,
  `SESSION_DURATION` and `LOCKOUT_DURATION` milliseconds.
- **Tests.** `tests/utils/realDb.ts` for anything where the `where` is the
  point; `fakeDb` ignores it. New pages go in `tests/ui-pages.test.ts`.
