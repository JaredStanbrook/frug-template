# Worker

One Worker, two Vite builds. worker/index.ts sets config, database and auth
before worker/core/app.tsx. Read architecture.md §2
for pipeline or mounts, §7 for bundling. @server, @views and @components map
to worker/core, worker/core/views and worker/core/components. Read registration.md for new
routes, schema, features or public/indexability changes. Use endpoints.md
only for unknown routes.

Work in worker/features/<name>/ and worker/site/. Skip backend.md for presentation alone. Otherwise read matching
backend.md headings (Routes for handlers and validation, Responding to HTMX,
Authorisation, Schema and validation, Migrations, Services, Configuration,
Errors, Performance or Testing). Auth, session and email changes require
architecture.md §5 and Authentication including Email. Guest email can be null
(GUESTS_ENABLED, docs/guests.md). For SMS see docs/texting.md (TWILIO_AUTH_TOKEN
is a Secret). For OAuth or agent tools follow mcp.md.

Use requireUser,
requireRole or requirePermission for routes, AccessControl.authorize for rows
and Auth.toSafeUser() at auth exits.

Keep money in integer cents (dollarsToCents, formatCents). Pass c.var.app
locale and currency to worker/core/views/lib/utils.ts. Store ISO strings. Use
worker/core/lib/dates.ts for UTC YYYY-MM-DD arithmetic and today(c.var.app.timezone)
for the user's day (APP_TIMEZONE).

Read [the htmx contract](htmx.md) for
browser requests and swaps. In frontend.md read Server views for JSX, The
layout shell for layout changes and Client islands for browser state.
