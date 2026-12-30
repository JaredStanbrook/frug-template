# Worker

One Worker, two Vite builds. worker/index.ts sets config, database and auth
before worker/app.tsx. Read architecture.md §2
for pipeline or mounts, §7 for bundling. @server, @views and @components map
to worker, worker/views and worker/components. Read registration.md for new
routes, schema, features or public/indexability changes. Use endpoints.md
only for unknown routes.

Use one router per feature, services for business logic and worker/schema
for tables. Skip backend.md for presentation alone. Otherwise read matching
backend.md headings (Routes for handlers and validation, Responding to HTMX,
Authorisation, Schema and validation, Migrations, Services, Configuration,
Errors, Performance or Testing). Auth, session and email changes require
architecture.md §5 and Authentication including Email. Guest email can be null
(GUESTS_ENABLED, docs/guests.md). For SMS see docs/texting.md (TWILIO_AUTH_TOKEN
is a Secret). For OAuth or agent tools follow mcp.md.

RBAC uses wrangler.jsonc and D1 grants on each request. Use requireUser,
requireRole or requirePermission for routes, AccessControl.authorize for rows
and Auth.toSafeUser() at auth exits.

Keep money in integer cents (dollarsToCents, formatCents). Pass c.var.app
locale and currency to worker/views/lib/utils.ts. Store ISO strings. Use
worker/lib/dates.ts for UTC YYYY-MM-DD arithmetic and today(c.var.app.timezone)
for the user's day (APP_TIMEZONE).

Keep views pure and swap IDs stable. In frontend.md read Server views for
new or restructured JSX, HTMX for browser requests or swap changes, The layout
shell for layout changes and Client islands for browser state. Skip it for
copy or styling alone.
