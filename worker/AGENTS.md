# Server rules (`worker/`)

Applies to everything under `worker/`, on top of the root `AGENTS.md`.
`worker/views/AGENTS.md` and `worker/components/AGENTS.md` add the UI rules.
Full detail: the frugal skill's `references/backend.md`. Database, migration
and test rules that reach outside `worker/` are in the root `AGENTS.md`.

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
- **Auth.** Never return a raw `users` row (`Auth.toSafeUser()`). Await
  anything that revokes a session. Roles and permissions come from D1 on every
  request, and are data in `wrangler.jsonc` vars, not code. `user.email` can
  be null: a guest (`GUESTS_ENABLED`, `docs/guests.md`) has only a name and a
  mobile number.
- **MCP tools** (`worker/mcp/tools/`): schemas derived from the feature's
  drizzle-zod schemas, queries from its service (shared with the route),
  `scope` `<feature>:read` or `:write`, `permission` from
  `PERMISSIONS_AVAILABLE`, `AccessControl.authorize()` in `run`, registered
  in `TOOLS`, tested in `tests/mcp.test.ts`. Full checklist: the frugal
  skill, "MCP tools".
