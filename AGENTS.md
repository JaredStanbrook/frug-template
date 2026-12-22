# AGENTS.md

The canonical instructions for any AI coding agent working in this
repository, whatever the harness (OpenCode, Claude Code, Codex, Copilot,
Gemini CLI, …) or model. Harness-specific files only point here; see
`docs/agents.md` for how each harness loads this file and the skills.

**Before building or styling anything, load the `frugal` skill**
(`.agents/skills/frugal/SKILL.md`) and the reference files it names for the
task. It holds the frontend/backend split, the registration steps a feature
needs to be reachable, the theme-token rules that keep light and dark mode
working, and the traps that produce no error. This file is the short version.
`architecture.md` has the full request lifecycle.

## What this repository is

A **template** for Cloudflare Workers websites: Hono on the edge,
server-rendered JSX with HTMX, D1 + Drizzle, and a configured (not written)
auth and RBAC system. Sites are made _from_ it, so changes here must stay
generic: resist encoding one site's domain into it.

- **Never configure the template itself.** Do not run `npm run configure`
  here or put real ids in `wrangler.jsonc`. CI checks that the placeholders
  are intact (`frug-app`, `frugal-template-db`, `change-me-files`, and the
  demo's D1 and KV ids, which are real on purpose). Real ids belong in a repo
  made from the template.
- **Every change is a release.** Bump `version` in `frugal.json` and add a
  `## [<version>] - <date>` section to `CHANGELOG.md`, written for the owner
  of a site that will upgrade. CI fails without both. Patch for fixes and
  docs, minor for features, major when a site must change something to keep
  working; name anything a site owner must do by hand (a new var, a data
  backfill). See `docs/template-versions.md`.
- Sites take changes with `npm run template -- upgrade`, a three-way merge of
  the diff between release tags. `drizzle/`, `CHANGELOG.md`, `frugal.json`
  and `design/brand.md` are not applied: sites run `npm run gen` for their own
  migration, so a hand-written data step in a template migration must be
  described in the changelog.

## Instruction and skill layout

| Path                          | Holds                                               |
| ----------------------------- | --------------------------------------------------- |
| `AGENTS.md` (this file)       | Repository-wide rules                               |
| `worker/AGENTS.md`            | Server rules: routes, guards, RBAC, auth, MCP tools |
| `worker/views/AGENTS.md`      | Server-rendered UI rules                            |
| `worker/components/AGENTS.md` | Client islands (Lit) and motion (GSAP)              |
| `.agents/skills/`             | Portable skills (below)                             |

Skills: `frugal` (building and styling anything here), `design` (the
two-stage design workflow), `design-sandbox` (its Stage 1), `design-review`
(read-only visual review).

**Read the nested file before editing under its folder.** Some harnesses load
it automatically and some only load files above the directory they started
in.

## Repository structure

- `worker/`: the application. `routes/` (feature-grouped; `web/`, `api/`,
  `admin/`), `views/` (server-rendered pages and components), `components/`
  (browser-side Lit islands, entry `main.ts`), `services/` (business logic),
  `schema/` (Drizzle + Zod), `config/` (env-driven config), `middleware/`,
  `lib/`, `mcp/` (the `/mcp` server for agents: OAuth, consent, tools).
- `drizzle/`: generated D1 migrations. Commit them.
- `public/`: copied into the client build, served by the `ASSETS` binding.
- `tests/`: Vitest, `*.test.ts`.
- `scripts/`: configure, create-admin, template upgrades, and the design
  tools (`shots`, `brand`, `ref`, `find`).
- `design/`: the brief, brand, reference sites and screenshots.
- `docs/`: brief prompt and template, deploy, template versions, MCP clients,
  agent harness setup.
- `examples/`: five example sites from shared section components, served at
  `/examples` under the dev server only and left out of the built worker.

Path aliases: `@server/*` → `worker/*`, `@views/*` → `worker/views/*`,
`@components/*` → `worker/components/*`.

**Do not read** in routine work or any design task (they are not built, and
reading them anchors a new design to an old one): `docs/reference-archive/`
(the retired showcase UI), `design/sandbox/` (Stage 1 screenshots; Stage 2
opens them only to check parity), `_sandbox/` (only the design workflow
reads or writes it).

## Architecture

- **One Worker, two Vite builds** (`vite.config.ts`). Default mode bundles
  `worker/index.ts` for the server with `hono/jsx`. `--mode client` bundles
  `worker/components/main.ts` for the browser with `hono/jsx/dom` and Lit.
  `worker/views/` runs on the server and never queries the database.
  `worker/components/` runs in the browser and loads only if registered in
  `main.ts`: a top-level import, or an `ISLANDS` entry for a lazy tag.
- **Request pipeline.** `worker/index.ts` runs the global middleware, which
  fills `c.var.app`, `c.var.authConfig`, `c.var.db` and `c.var.auth`.
  `worker/app.tsx` mounts the routers, and order matters: `seoRoute` and
  `/dev` come before `globalRenderer`; everything after `accessGate` sits
  behind the optional invitation gate; admin routers mount on the `admin`
  sub-app, which applies `requireRole("admin")`. Unmatched paths fall through
  to `ASSETS`, then the 404 page.
- **Config is per request.** `worker/config/` parses the string env vars on
  every request. Roles and permissions are data in `wrangler.jsonc` vars
  (`ROLES_AVAILABLE`, `PERMISSIONS_AVAILABLE`, `ROLES_INHERENT`), not code.
- **One handler, two responses.** `htmxResponse()` returns the fragment for an
  `HX-Request` and the full page otherwise. Guards answer HTMX with
  `HX-Redirect` and plain requests with a 302. Toasts: `htmxToast()` on the
  current response, `flashToast()` across a redirect.
- **Two authorization layers.** Route guards (`requireUser`, `requireRole`,
  `requirePermission`) decide whether a page is reachable.
  `AccessControl.authorize(user, resource, action, ownerId?)` decides per row.
- **Sessions** are an HS256 JWT in an httpOnly cookie, backed by a `sessions`
  row; roles and permissions are re-read from D1 on each request.
- **Typed API.** `app.tsx` exports `AppType`; `worker/components/lib/utils.ts`
  builds a Hono RPC client from it.

## Commands

- `npm run dev`: Vite dev server on `:3000`. First run `npm run migrate:local`
  once; `.dev.vars` (copy `.dev.vars.example`) needs `JWT_SECRET`, and
  passkeys also need `RP_ID=localhost` and `ORIGIN=http://localhost:3000`.
- `npm run build`: `wrangler types`, typecheck, client and server bundles.
  Keep the `wrangler types` step: `worker-configuration.d.ts` is generated,
  not committed.
- `npm run lint`, `npm run format` (check), `npm run format:write`,
  `npm run typecheck`, `npm run test`. One test file:
  `npx vitest run tests/auth.test.ts`; one test: add `-t "<name>"`.
- **CI runs lint, format, build, then test. Run all four before pushing.**
- `npm run gen`: regenerate Drizzle migrations and `worker-configuration.d.ts`.
  Run after **any** change to `worker/schema/` or `wrangler.jsonc`.
- `npm run deploy`: migrate then deploy (the Cloudflare dashboard's Deploy
  command). `npm run preview`: the real worker under Wrangler.
- `npm run template`: template releases not yet applied; `-- upgrade` applies.
- `npm run shots`, `brand`, `ref`, `find`: design tools (frugal skill,
  `references/design.md`). They use Playwright, which is not a dependency.
- A fresh environment needs `scripts/agent-setup.sh` (`npm install` and
  `wrangler types`) before it can build. Some harnesses run it for you
  (`docs/agents.md`).
- **Regenerate `package-lock.json` only with `npm install --package-lock-only`.**
  A plain `npm install` records only the optional platform binaries for the
  machine it ran on (`@tailwindcss/oxide-*`, `@esbuild/*`, `@rollup/*`,
  `lightningcss-*`, `@img/sharp-*`), and Cloudflare's `npm clean-install`
  then aborts with `Missing: <pkg> from lock file`. A local `npm ci` may still
  pass; check that an entry such as
  `node_modules/@tailwindcss/oxide-darwin-arm64` exists.

## Coding conventions

- TypeScript only. Two-space indent, double quotes, semicolons, 100-column
  print width (Prettier enforces this).
- Feature-based folders under `worker/routes/`; keep JSX fragments small.
- Prefer server-rendered HTMX fragments; a Web Component only when client
  state is genuinely unavoidable.
- Money is integer cents (`dollarsToCents`, `formatCents`). Dates are ISO
  strings in the database; calendar dates are `YYYY-MM-DD` via
  `worker/lib/dates.ts`. `JWT_EXPIRY` is **seconds**; `SESSION_DURATION` and
  `LOCKOUT_DURATION` are milliseconds. Mixing them up is silent.
- Soft-delete with `deletedAt`, filter with `isNull`, and use `.returning()`
  so a write that matched nothing is reported, not reported as success.
- Explain _why_ in comments, not _what_; match the surrounding density.

## Database and migrations

- Drizzle tables in `worker/schema/`, Zod validators derived with
  `drizzle-zod`. Change the table, then `npm run gen`; never hand-edit
  `drizzle/` or duplicate validators. Import `zValidator` from
  `@server/lib/validator`, not the package.
- Scope every query by owner in the `where` clause, never only in a check
  after the load.
- `db.batch()` only for single-table selects: D1 reads a joined batch back by
  column name and lands values in the wrong fields. Send joins through
  `Promise.all`.
- D1 migrations are forward-only and run on deploy; a destructive change
  needs a forward fix, not a rollback.

## Testing

- `tests/ui-pages.test.ts` asserts every route renders and guards redirect.
  Add each new page's paths there.
- `tests/utils/fakeDb.ts` ignores `where` clauses: a shape stub for render
  tests only. Use `tests/utils/realDb.ts` (in-memory SQLite from
  `drizzle/*.sql`) where the query is the point: auth, ownership, filtering.
- Tests check that HTML comes back, not that it is legible. After a UI change,
  with `npm run dev` running, run `npm run shots -- /path --a11y` (`--auth`
  for signed-in pages) and look at the PNGs in `design/shots/`, or run the
  `design-review` skill.

## Making a feature reachable

A feature that renders but cannot be reached has usually missed one of:

- the router mounted in `worker/app.tsx`
- `menuConfig` in `worker/views/components/NavBar.tsx`
- permissions in `wrangler.jsonc`, then `npm run gen`
- the resource in the `Resource` union in `worker/services/access.service.ts`
- the table in `worker/routes/dev.tsx`
- the paths in `tests/ui-pages.test.ts`
- for a public page, `title` and `description` in `c.render` and an entry in
  `STATIC_ROUTES` (`worker/routes/seo.ts`)
- for agents, MCP tools in `worker/mcp/tools/` (frugal skill, "MCP tools")

**Starter kits** (`kits/<name>/`) are features delivered as installable
folders. Never edit a kit to fix the template, or the template for one kit: add
a generic extension point instead. Contract: `worker/lib/kits.ts`, wiring:
`worker/kits.ts`, test kit: `tests/fixtures/kits/example`. `kits/index.ts` is
generated; do not edit it.

The Notes feature in `examples/notes-demo/` and `worker/schema/note.schema.ts`
is the worked example. Kit installation removes the example implementation
and retains the schema to preserve data.

## Security

- `JWT_SECRET` is a Cloudflare **Secret**: never a `wrangler.jsonc` var, never
  a Build variable (those exist only during the build). Never add a fallback
  such as `env.JWT_SECRET || "default"`.
- Never return a raw `users` row: `Auth.toSafeUser()` strips `passwordHash`,
  `pin` and `totpSecret`, and every exit from the auth service goes through
  it. Await anything that revokes a session.
- The first admin comes from `BOOTSTRAP_ADMIN_EMAIL`, which only fires while
  no admin exists. Do not loosen those conditions.
- `RP_ID`, `ORIGIN` and `MCP_SERVER_URL` must match the deployed domain, or
  passkeys, emailed links and MCP fail silently.
- Email goes through Cloudflare Email Service (`EMAIL` binding, `EMAIL_FROM`,
  `worker/services/email.service.ts`). Texts go through Twilio
  (`worker/services/sms.service.ts`, `docs/texting.md`; `TWILIO_AUTH_TOKEN`
  is a Secret). Never log an email or text body outside localhost: its links
  and codes work like a password.
- Redirect only through `safeNextPath`, never to a raw query value.
- Report security issues per `SECURITY.md`.

## Design and accessibility

**A new page, a new site look or a big restyle goes through the two-stage
design workflow** (the `design` skill): Stage 1 builds it unanchored in
`_sandbox/` from `PRODUCT.md` and stops for the owner's approval; Stage 2
ports it. A small change to an existing page follows the frugal skill's
`references/design.md`. For a new section, find before you build:
`npm run find -- <tag>` searches HyperUI, daisyUI, Flowbite and Preline, then
the template's own `examples/`; adapt the chosen one into tokens, Hono JSX
and HTMX, and credit it on the file's first line
(`references/discovery.md`). `npm run find -- get <library>:<id>` saves a
candidate to the git-ignored `design/found/`. The HyperUI MCP server is
configured for harnesses that read `.mcp.json` or `opencode.json`.

The owner writes one document, the brief (`design/brief.md`). The agent
writes `PRODUCT.md` from it at setup; Stage 1 writes `DESIGN.md`.

When design guidance disagrees (the project's skills, or third-party ones
such as `impeccable`, `make-interfaces-feel-better` and the `gsap-*` skills,
where installed), the higher rule wins:

1. **`PRODUCT.md` and `DESIGN.md`.** `PRODUCT.md` is the functional truth
   (who it is for, what they do); `DESIGN.md` holds the approved, locked
   tokens. Both override any generic aesthetic heuristic. Neither exists in
   the template.
2. **WCAG 2.2 AA**, over decorative motion and styling: text contrast 4.5:1
   (3:1 for large text and UI edges) in both themes; a visible label on
   every control (placeholder text is not one); interactive targets at least
   40px (the template uses `h-11`, 44px); no hover-only control; visible
   focus (`focus-visible:ring-2 ring-primary`); a `prefers-reduced-motion`
   path for every animation, where the content is complete and still.
3. **Official GSAP guidance** over third-party animation examples: cleanup
   with `gsap.context()` and `revert()`, ScrollTrigger on the timeline,
   `gsap.quickTo()`. Here all of it goes through `registerAnimation()`
   (`worker/components/AGENTS.md`).
4. **Final polish:** concentric radii (outer = inner + padding),
   `text-balance` on headings and `text-pretty` on body copy, `tabular-nums`
   on figures that line up, transitions that name their properties.
   `transition: all` (`transition-all`) and `will-change: all` are banned.

Styling rules the build does not catch (`tests/conventions.test.ts` catches
most; a genuine exception gets `theme-exempt` at the end of the line):

- **Theme tokens only.** The theme is daisyUI's variables (`--color-base-100`,
  `--color-primary`, …) in `:root` and `.dark` in `worker/index.css`. Use
  `bg-base-100`, `text-base-content/70`, `primary`, `success`, `warning`,
  `error`; never a palette colour (`bg-white`, `bg-emerald-100`, even with a
  `dark:` twin), never shadcn names (`bg-card`, which build no CSS;
  `scripts/migrate/daisyui-names.ts` rewrites them), never `data-theme`. daisyUI
  components take a `d-` prefix (`d-btn`); unprefixed ones render unstyled.
- **Whole class names only.** Interpolated classes (`grid-cols-${n}`) are
  never generated; map each value to a whole class name.
- Tailwind v4 is configured only in CSS (`@theme`, `@plugin`, `@source` in
  `worker/index.css`). Do not add a `tailwind.config.*`.
- No pasted library script hooks (`x-data`, `data-accordion`, `hs-*`), and an
  `// Adapted from` credit must name a library in `THIRD-PARTY-NOTICES.md`.
- Files under `public/` are served by Cloudflare's asset layer before the
  Worker runs. Hashed chunks and fonts are cached for a year in
  `public/_headers`; a new self-hosted font gets a new file name and an entry
  there.

## Git and contributions

- Conventional Commits (`CONTRIBUTING.md`). Keep PRs focused; note schema or
  migration changes explicitly; include before/after screenshots for
  user-visible UI changes.
- Deployment is Cloudflare's Git integration: `npm run build`, then
  `npm run deploy`, on every push. Keep both working under plain npm (no
  `bunx` or `bun run` inside `package.json` scripts).

## How to work here

- Read before you write: the files a change touches, their callers and tests.
  Make the smallest change that fully solves the task, and finish every place
  it must reach (callers, tests, fixtures, registration).
- Load the relevant skill and reference file before a task it covers, rather
  than working from memory of this template.
- Delegate independent research or review to a subagent where the harness
  supports one (for example `design-sandbox` and `design-review`); otherwise
  do the work sequentially in the same session.
- Run the four CI checks before calling work done; for UI work, also look at
  the screenshots. Report failures as they are, with the output.
- Ask before anything outward-facing or hard to undo: pushing, deploying,
  deleting data, changing Cloudflare configuration.
- Do not commit secrets (`.dev.vars`, credentials). Model and provider
  choice belong to the user's harness configuration, never to this
  repository.
