# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

The rest of this file covers what AGENTS.md leaves out. Load the `frugal` skill
before building or styling anything; `architecture.md` has the full request
lifecycle.

## Rule precedence

When design and engineering skills disagree (`impeccable`, `transitions.dev`,
`gsap-*`, `make-interfaces-feel-better`, `frontend-audit`, `webapp-testing`,
`frugal`), the higher rule wins:

1. **`PRODUCT.md` and `DESIGN.md`.** `PRODUCT.md` is the functional truth
   (who it is for, what they do). `DESIGN.md` holds the approved, locked
   brand tokens. Both override any generic aesthetic detector or "AI slop"
   heuristic. Neither exists in the template. Claude writes `PRODUCT.md`
   from the owner's brief (`design/brief.md`) at setup; `/design` Stage 1
   writes `DESIGN.md`.
2. **WCAG 2.2 AA** overrides decorative motion and styling: contrast, visible
   labels, interactive targets at least 40px (the template uses 44px), and a
   `prefers-reduced-motion` path for every animation.
3. **Official `gsap-*` skills** override third-party animation examples on
   lifecycle cleanup (`gsap.context()` and `revert()`), ScrollTrigger attached
   to timelines, and `gsap.quickTo()`. In this repo all of that goes through
   `registerAnimation()` in `worker/components/lib/animations.ts`.
4. **`make-interfaces-feel-better`** governs final polish: concentric radii
   (outer = inner + padding), `text-wrap: balance` on headings and `pretty`
   on body text, `tabular-nums` on figures, and transitions that name their
   properties. `transition: all` and `will-change: all` are banned.

Path-scoped detail lives in `.claude/rules/`: `backend.md` loads for server
files, `frontend.md` for UI files.

## Folders not to read

Skip these in routine work and in every design task. They are not built and
reading them anchors a new design to an old one:

- `docs/reference-archive/`: the template's retired showcase UI.
- `design/sandbox/`: `/design` Stage 1 screenshots. Stage 2 opens them only
  to check parity, never as input to a different design.
- `_sandbox/`: the Stage 1 static sandbox. Only `/design` reads or writes it.

## Template repo, not a site

- Do not run `npm run configure` here or put real ids in `wrangler.jsonc`. CI
  checks that the placeholders are intact (`frug-app`, `frugal-template-db`,
  `change-me-files`, and the demo's D1 and KV ids, which are real on purpose).
  Real ids belong in a repo made _from_ the template.
- Release size: patch for fixes and docs, minor for features, major when a site
  must change something to keep working. The changelog section names anything a
  site owner must do by hand (a new var, a data backfill).
- Sites take changes with `npm run template -- upgrade`, a three-way merge of
  the diff between release tags. `drizzle/`, `CHANGELOG.md` and `frugal.json`
  are not applied: sites run `npm run gen` to write their own migration. A
  hand-written data step in a template migration has to be described in the
  changelog, or sites never get it.

## Commands

- One test file: `npx vitest run tests/auth.test.ts`. One test: add `-t "<name>"`.
- CI runs `npm run lint`, `npm run format` (check only), `npm run build`, then
  `npm run test`. Run all four before pushing.
- In a web session, `.claude/hooks/session-start.sh` has already run
  `npm install` and `wrangler types`.
- Running locally: `npm run migrate:local` once, then `npm run dev`. `.dev.vars`
  needs `JWT_SECRET`; passkeys also need `RP_ID=localhost` and
  `ORIGIN=http://localhost:3000`.

## Architecture

- **One Worker, two Vite builds** (`vite.config.ts`). Default mode bundles
  `worker/index.ts` for the server with `hono/jsx`. `--mode client` bundles
  `worker/components/main.ts` for the browser with `hono/jsx/dom` and Lit.
  `worker/views/` runs on the server and never queries the database.
  `worker/components/` runs in the browser and loads only if registered in
  `main.ts`: a top-level import, or an `ISLANDS` entry for a lazily loaded tag.
- **Request pipeline.** `worker/index.ts` runs the global middleware, which
  fills `c.var.app`, `c.var.authConfig`, `c.var.db` and `c.var.auth`.
  `worker/app.tsx` mounts the routers, and order matters there. `seoRoute` and
  `/dev` come before `globalRenderer`. Everything after `accessGate` sits behind
  the optional invitation gate. Admin routers mount on the `admin` sub-app,
  which already applies `requireRole("admin")`. Unmatched paths fall through to
  `ASSETS` (the client build plus `public/`), then the 404 page.
- **Config is per request.** `worker/config/` parses the string env vars on
  every request. Roles and permissions are data in `wrangler.jsonc` vars
  (`ROLES_AVAILABLE`, `PERMISSIONS_AVAILABLE`, `ROLES_INHERENT`), not code.
- **One handler, two responses.** `htmxResponse()` (`worker/lib/htmx-helpers.ts`)
  returns the fragment for an `HX-Request` and the full page otherwise. Guards
  answer HTMX with `HX-Redirect` and plain requests with a 302. Toasts:
  `htmxToast()` on the current response, `flashToast()` across a redirect.
- **Two authorization layers.** Route guards (`requireUser`, `requireRole`,
  `requirePermission`) decide whether a page is reachable.
  `AccessControl.authorize(user, resource, action, ownerId?)` decides per row:
  admin bypasses, and a `.any` permission crosses owners.
- **Sessions** are an HS256 JWT in an httpOnly cookie. Roles and permissions
  are re-read from D1 on each request, so revoking one takes effect at once.
- **Typed API.** `app.tsx` exports `AppType`, and
  `worker/components/lib/utils.ts` builds a Hono RPC client from it.

## Building a section or component

A new page or a new look goes through `/design`: Stage 1 builds it unanchored
in `_sandbox/`, Stage 2 ports it. For a smaller section on an existing page,
find before you build. `npm run find -- <tag>` searches HyperUI, daisyUI,
Flowbite and Preline live and lists the template's own `examples/` sections
last as the fallback. `npm run find -- get <library>:<id>` saves a candidate
to the git-ignored `design/found/`. Adapt the chosen one into theme tokens,
Hono JSX and HTMX, and credit it on the file's first line.
`.claude/skills/frugal/references/discovery.md` has the colour mapping and
how to rebuild each kind of interaction. The HyperUI MCP server is in
`.mcp.json`.

## Making a new feature reachable

A feature that renders but cannot be reached has usually missed one of these:

- mount the router in `worker/app.tsx`
- add it to `menuConfig` in `worker/views/components/NavBar.tsx`
- add permissions to `wrangler.jsonc`, then `npm run gen`
- add the resource to the `Resource` union in `worker/services/access.service.ts`
- add the table to `worker/routes/dev.tsx`
- add the paths to `tests/ui-pages.test.ts`
- for a public page, set `title` and `description` in `c.render` and add it to
  `STATIC_ROUTES` in `worker/routes/seo.ts`
- for agents, add MCP tools in `worker/mcp/tools/` (frugal skill, "MCP tools")

## What the build does not catch

- `tests/conventions.test.ts` fails on any palette colour (`bg-emerald-100`,
  `bg-white`), even with a `dark:` twin, and on hover-only controls
  (`opacity-0` with `group-hover:opacity-100`). Use theme tokens (`bg-base-100`,
  `text-base-content/70`, `success`, `warning`). A genuine exception gets
  `theme-exempt` at the end of the line.
- Interpolated Tailwind classes (`grid-cols-${n}`) are never generated. Map
  each value to a whole class name.
- Tests check that HTML comes back, not that it is legible. After a UI change,
  with `npm run dev` running, run `npm run shots -- /path --a11y` (add `--auth`
  for signed-in pages) and read the PNGs in `design/shots/`. The
  `design-reviewer` agent does the same and reports findings.
- The conventions test also fails on library script hooks (`x-data`,
  `data-accordion`, `hs-*`), on an `// Adapted from` credit naming a library
  missing from `THIRD-PARTY-NOTICES.md`, on unprefixed daisyUI classes and on
  `data-theme`. These catch a pasted component that was never adapted.
- The theme is daisyUI's variables (`--color-base-100`, `--color-primary`) in
  `:root` and `.dark` in `worker/index.css`, and its colour classes
  (`bg-base-100`, `text-base-content/70`) are the template's. Names from
  shadcn/ui (`bg-card`, `text-muted-foreground`) build no CSS; the
  conventions test catches them, and `scripts/migrate/daisyui-names.ts`
  rewrites them. daisyUI components take a `d-` prefix (`d-btn`); an
  unprefixed one renders unstyled without an error.

## Other folders

- `examples/`: five example sites built from shared section components. They
  are served at `/examples` under the dev server only, and left out of the
  built worker.
- `design/`: brand, reference sites and screenshots, used by `/design` and
  `npm run brand`, `ref` and `shots`.
