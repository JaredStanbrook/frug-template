# Worker

Apply root safety rules and the frugal Registration checklist. Use one Hono
router per feature. For changed guards or row permissions read backend.md Authorisation. For
changed HTMX response behavior read Responding to HTMX. For presentation-only
edits use the frugal UI guidance. RBAC is request configuration in wrangler.jsonc.
For auth/session changes read architecture.md §5 and backend.md Authentication.
Guest email can be null (GUESTS_ENABLED, docs/guests.md).
For tools follow frugal references/mcp.md. Error responses follow backend.md Errors.

Use requireUser, requireRole or requirePermission for reachability and
AccessControl.authorize for row permissions. RBAC grants are loaded from D1
on every request. Use Auth.toSafeUser() at auth service exits.
