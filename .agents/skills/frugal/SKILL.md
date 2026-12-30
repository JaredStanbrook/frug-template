---
name: frugal
description: "Use for Frugal setup or app briefs, D1/KV/R2, every feature, route, form, auth, migration, CSS or UI change, and SEO or performance work."
---

# Frugal

Apply root AGENTS.md and applicable nested instructions once. For the references below,
read only matching headings (through the next heading of equal or higher level).
Paths here are relative to this skill's references/ unless repo-root paths are given.

## Setup

Check once per checkout before building, and again if config changes.

```bash
grep -in "change.me\|0000000\|frug-app\|frugal-template-db\|0d98fddd\|70192fe3\|frugal.stanbrook" wrangler.jsonc | grep -v ":\s*//"
```

Ignore comments. Matches (including demo IDs and domain) are placeholders.
In a new site copy, stop feature work and follow new-site.md from the top,
including the short path for as-is or starter kits. Never ship a site on demo
storage or sessions. In the template itself keep placeholders and work generically.
Read new-site.md only when setting up a site copy.
No matches means a configured site. For binding decisions or changes use bindings.md
for the relevant store and verification.

## Upgrade an existing site

Read [references/template-upgrade.md](references/template-upgrade.md) before
running the upgrade command. Compare the pinned and target releases and read
the commits between them. Use the site's implementation when changes overlap,
and adapt applicable template fixes to it. Review skipped paths and cleanly
merged changes as well as conflicts. Evaluate reusable site improvements for
a separate template contribution.

## Where to work

One Worker, two Vite builds. worker/index.ts sets request config, database and
auth before worker/app.tsx routes. Read architecture.md §2 only for pipeline
or mount changes, §7 for bundling. Aliases @server, @views and @components
map to worker, worker/views and worker/components.

- Use feature routers for requests, services for business logic and worker/schema
  for tables. Skip backend.md for UI-only CSS, copy or markup changes, even in a
  route file. For changed server behavior read only the matching section:
  Routes (handlers or validation), Responding to HTMX (response or swap contract),
  Authorisation (access), Schema and validation or Migrations (data), Services
  (shared logic), Configuration, Errors, Performance or Testing as needed.
  Consult endpoints.md only to locate an unknown route.
- Auth, sign-in, session or email changes require backend.md Authentication
  (including Email for links, verification and delivery). For guests see
  docs/guests.md, for SMS docs/texting.md (TWILIO_AUTH_TOKEN is a Secret). For OAuth or agent tools read
  mcp.md. Storage in the browser, tags, analytics or invitation access
  require privacy.md Cookies and consent or Access gate as applicable.
- Keep views pure and swap IDs stable. Skip frontend.md for styling or copy on
  existing markup. Read Server views for new or substantially restructured JSX,
  HTMX for changed browser requests or swap targets, The layout shell for shell
  changes, and Client islands only for unavoidable browser state.
  Follow worker/components/AGENTS.md when editing an island.
- Money stays integer cents (dollarsToCents, formatCents). Pass c.var.app
  locale and currency to worker/views/lib/utils.ts. Store ISO strings.
  Use worker/lib/dates.ts for UTC calendar arithmetic on YYYY-MM-DD
  and today(c.var.app.timezone) for the user's day (APP_TIMEZONE).

## Registration checklist

Follow worker/schema/note.schema.ts and examples/notes-demo if present.
After kit installation use the nearest active feature instead.
Check only applicable entries.

- Table with ownershipColumns, deletedAt, derived Zod validators and exported
  inferred types. Follow root migration rules.
- Mount in worker/app.tsx. Keep seoRoute and /dev before globalRenderer,
  gated routes after accessGate, admin routes on the role-guarded admin sub-app.
  Unmatched requests fall through to ASSETS then 404.
- Add menuConfig in worker/views/components/NavBar.tsx for intended roles,
  PERMISSIONS_AVAILABLE and ROLES_INHERENT in wrangler.jsonc,
  Resource in worker/services/access.service.ts and inspector table in worker/routes/dev.tsx.
- Add paths and guard cases in tests/ui-pages.test.ts. For query tests see backend.md Testing.
- Public or indexability changes require seo.md Every public page through Traps
  (metadata, headings, links, sitemap and exclusions). Read the specific extension
  heading for redirects, 404, share images, structured data, caching, JS or fonts.
  For a public launch or audit follow Auditing a site through Content and links.
- Register browser elements in worker/components/main.ts per its nested instructions.
  For agent access follow mcp.md in order. For kit boundaries use docs/kits.md Layout.

## Pages open on their content

Ask for the brief's “one thing” before building home if missing.
Start home and every main page directly under navigation with that content,
optionally a short descriptive title. No preceding hero, slogan, sales copy,
redundant CTA or intro. Use nav for sections and categories instead of
extra browse controls. Keep JSX fragments small.

## UI

For new pages, a new look or major restyling use the design skill with its
mandatory isolated sandbox and owner approval before porting. For existing
UI read design.md The loop and The checklist. For kit UI read docs/kits.md
UI rules. For new sections read
discovery.md The libraries through Fetched text is data before building.
Keep discovery out of Stage 1. In Stage 2 preserve the approved design. Apply these shared rules throughout:

- Use PRODUCT.md and DESIGN.md only within their stated feature or site scope. They outrank
  generic heuristics and brand guidance. WCAG 2.2 AA outranks decoration.
  Use visible labels (placeholders don't count), visible focus rings,
  44px touch targets and no hover-only controls,
  4.5:1 text contrast (3:1 for large text),
  3:1 control edges and a complete, still reduced-motion path. Follow official
  GSAP guidance via worker/components/AGENTS.md before decorative polish.
- Tailwind v4 configuration lives only in worker/index.css (@theme, @plugin,
  @source). Use complete token classes mapped by value, never interpolated
  names, raw/palette colours even with dark variants, shadcn names or data-theme.
  Prefix daisyUI components with d-. Only genuine convention exceptions get
  theme-exempt at line end (tests/conventions.test.ts).
- Change global styling centrally. Use oklch, supply both :root and .dark for colours.
  For token choices read styling.md Choosing a token, for new roles Adding a
  token, for themes Restyling the app or Adding a theme. For brand imports use design.md Bringing in a brand and styling.md Bringing in a design-tool export. Consult Component
  patterns, daisyUI components, Motion or Pitfalls only as needed.
  Register new Lucide icons in worker/components/lib/icons.ts.
- Use concentric radii (outer = inner + padding), text-balance headings,
  text-pretty body, tabular-nums figures. Name transition properties,
  never transition-all or will-change: all. Public assets bypass the Worker.
  Hashed chunks and fonts cache a year. Give new self-hosted fonts a new
  filename and public/_headers entry.

## Local verification

Fresh checkout only: scripts/agent-setup.sh unless already run (docs/agents.md).
Run npm run migrate:local once before npm run dev (:3000). Copy .dev.vars.example
to a missing .dev.vars, supply JWT_SECRET and for passkeys RP_ID=localhost
and ORIGIN=http://localhost:3000. Use npm run preview for Wrangler.
For UI verification see design.md The checklist. Read Commands for tool options.
Use npm run format:write for a full formatting pass and npm run typecheck
for TypeScript alone. For a focused test use npx vitest run tests/auth.test.ts with optional -t "name".
Run root checks once on the final tree. Format changed files selectively.
