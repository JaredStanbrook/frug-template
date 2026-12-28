## MCP tools

`/mcp` is a remote MCP server for agents (the `frug-brain` Cloudflare Agent,
Claude, any MCP client), in `worker/mcp/`. Clients register themselves,
send the user to `/authorize`, and get an OAuth token bound to
`MCP_SERVER_URL`. `/authorize` only shows consent to a session signed in with
two factors: require `sessions.auth_method` in
`TWO_FACTOR_METHODS` (auth.service.ts), the authoritative allowlist.
Each request re-reads the user, roles and permissions from D1, so revoking a
role or deactivating an account applies to agents at once.

A tool is data in `worker/mcp/tools/` (`defineTool`), and the scopes the
OAuth server offers are derived from the tools. **When you build a Drizzle
feature agents should reach, add its tools in this order:**

1. **Service first.** Put the queries in `worker/services/<feature>.service.ts`
   and call them from both the route and the tool, so both answer from the
   same owner-scoped `where`. Never
   query in the tool itself.
2. **Schemas from Drizzle.** `inputSchema` and `outputSchema` come from the
   feature's drizzle-zod schemas: `insert<X>Schema.pick({...})` for writes,
   `select<X>Schema` for results, `.shape.<field>` for single fields. The
   `outputSchema` root must be an object: wrap lists as `{ items: [...] }`.
   No transforms in an input schema: they have no JSON Schema form.
3. **Scope and permission.** `scope: "<feature>:read"` for reads,
   `"<feature>:write"` for anything that changes data (asked for as a
   step-up, answered `403 insufficient_scope` until approved).
   `permission: "<feature>.<action>"` from `PERMISSIONS_AVAILABLE`: a user
   without it never sees the tool.
4. **Authorize per row.** Call `AccessControl.authorize()` in `run`, with the
   owner id for a row you loaded, exactly as the route does.
   `run(args, { db, props, app })`: `props` is the caller, `app` the site's
   settings as pages get them in `c.var.app`. Use `app.timezone` for "today"
   (`today(app.timezone)`), never UTC.
5. **Register it** in `TOOLS` in `worker/mcp/tools/index.ts`. Mutations are
   logged to `auth_logs` (`mcp_mutation`) by the registry; do not log
   arguments yourself, they are user content.
6. **Test it** in `tests/mcp.test.ts`: listed only with the permission, a
   write refused without its scope, and a real call through the token.

`wrangler dev` rewrites the request host to the production route, so the
URL no longer matches `MCP_SERVER_URL` and `/mcp` answers 404 there. Preview
MCP with `npx wrangler dev --local-upstream localhost:8787` (and
`MCP_SERVER_URL`, `ORIGIN` on that port in `.dev.vars`), or use
`npm run dev`.

Connecting a client (Claude, the MCP Inspector, an `agents` SDK Agent) and
disconnecting one: `docs/mcp-clients.md`. Grants show on the profile page
under "Connected apps"; "sign out everywhere" and a password reset revoke
them all (`revokeAllGrants` in `worker/mcp/oauth.ts`).
