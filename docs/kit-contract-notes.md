# Kit contract notes (Phase 0)

What frug-template is today, read against the starter-kit plan, and the
extension points proposed for Phase 1. Nothing here is built yet. Where the
template differs from what the plan assumed, the difference is called out
under **Plan impact**.

## 1. Backend framework and routing

- **Hono 4** on Cloudflare Workers. `worker/index.ts` builds the worker: global
  middleware (logger, CORS, canonical URL, `requireSecrets`, config, db, auth)
  and then `worker.route("/", routes)`.
- `worker/core/app.tsx` mounts every router **by hand, in order**: `seoRoute`, `/dev`,
  MCP protocol routes, then `globalRenderer`, then `accessGate`, then the
  feature routers (`/admin` sub-app with `requireRole("admin")`, auth pages,
  `/notes`, `/profile`), then `/api/*`. Order matters: anything after
  `accessGate` sits behind the optional invitation gate.
- Feature routers are `new Hono<AppEnv>()` exported from `worker/core/routes/*.tsx`,
  guarded with `requireUser` / `requireRole` / `requirePermission`. Row-level
  checks go through `AccessControl.authorize(user, resource, action, ownerId?)`
  (`worker/core/services/access.service.ts`), whose `Resource` type is a closed
  union (`"notes" | "access"`).
- `app.tsx` exports `AppType` for the typed RPC client.

**Plan impact:**

- **There is no filesystem at runtime.** The worker is a bundle; it cannot
  "discover folders in `kits/` at boot". Kits must be wired in at build time
  through static imports.
- `npm run build` runs Vite, but `npm run deploy` is `wrangler deploy` with
  `main: worker/index.ts`, so **Wrangler's esbuild bundles the deployed
  worker**, not Vite. Vite-only features such as `import.meta.glob` would work
  in dev and tests and break on deploy. A generated registry file with plain
  static imports works under all three.

## 2. Views and HTMX

- **No template engine.** Views are Hono JSX components (`worker/core/views/`),
  imported directly by routes. There is nothing to "register" for kit views:
  a kit imports its own components, and `@views/*` for template ones.
- `c.render(jsx, { title, description, … })` wraps content in
  `worker/core/views/Layout.tsx` via `globalRenderer` (`worker/core/middleware/renderer.middleware.tsx`).
- HTMX: `htmxResponse(c, title, fragment, fullPage?)` in `worker/core/lib/htmx-helpers.ts`
  returns the fragment for `HX-Request-Type: partial`, the full page otherwise.
  Toasts: `htmxToast` (same response), `flashToast` (across a redirect);
  also `htmxRedirect`, `htmxTrigger`, `htmxPushUrl`.
- **Caveat:** the layout uses `hx-boost`, so ordinary navigation also sends
  `HX-Request`. The notes feature distinguishes a real fragment swap by
  `HX-Target` in `tag#id` format (`worker/features/notes/routes.tsx`). Kits with
  targeted fragments must do the same, or a boosted
  link gets a bare fragment.
- Styling is Tailwind v4 + daisyUI tokens (`worker/index.css`). Tailwind's
  preflight resets element styles, so **classless semantic HTML renders almost
  unstyled** (headings same size as body, tables with no borders or padding).

**Plan impact:** rule 4 (kit UI bare, styling only from the base layout) needs
the template to supply default element styles for kit content. See extension
point E6.

## 3. Database and migrations

- **D1 (SQLite) + Drizzle ORM.** Tables in `worker/core/schema/*.ts`, Zod validators
  derived with `drizzle-zod`. `c.var.db` is the Drizzle client.
- Migrations are **generated**, never hand-written: `npm run gen` runs
  `drizzle-kit generate` over `drizzle.config.ts` (`schema: ./worker/core/schema/*.ts`)
  into `drizzle/` (SQL + `drizzle/meta/` snapshots and journal).
- They are **applied by Wrangler**: `wrangler d1 migrations apply DB` (local,
  `npm run migrate:local`) and `--remote` inside `npm run deploy`. Wrangler
  tracks applied files by name in its `d1_migrations` table. One
  `migrations_dir` per binding (`drizzle`).
- Migrations are forward-only. Template upgrades deliberately skip `drizzle/`:
  each site generates its own migrations from the patched schema files.
- Tests: `tests/utils/realDb.ts` builds an in-memory SQLite from `drizzle/*.sql`
  through `node:sqlite`; `tests/utils/fakeDb.ts` is a shape stub.

**Plan impact:** a separate "kit migration runner tracked per kit" would fight
both Drizzle (its snapshot/journal would not know the kit tables, so the next
`npm run gen` tries to create or drop them) and Wrangler (one migrations folder,
one tracking table). Proposed instead (E4): **kits ship Drizzle schema files,
not SQL**; `drizzle.config.ts` also globs `kits/*/schema/*.ts`; the installer
runs the existing `npm run migrate:local`, which generates this site's
migration and applies it. Remote applies on the next deploy, as for any schema
change. "Run once" then comes for free from Wrangler's tracking. Kit tables
also reach `realDb` tests automatically.

Consequence for `kit remove`: removing the schema files and running `gen`
produces a `DROP TABLE` migration that **runs against production on the next
deploy**. See open question Q4.

## 4. MCP tools

- `/mcp` is a stateless MCP server behind OAuth (`worker/core/mcp/server.ts`).
- Tools are data: `defineTool({ name, title, description, scope?, permission?,
inputSchema, outputSchema, run })` (`worker/core/mcp/tools/define.ts`), collected
  in the `TOOLS` array in `worker/core/mcp/tools/index.ts`.
- `createServer()` registers only tools the caller's live permissions allow
  (`canUse`). The OAuth scope catalogue (`SCOPES`, `READ_SCOPES`) is derived
  from `TOOLS`, and `:write` scopes are audit-logged automatically.

**Plan impact:** a good fit. Kit tools only need to be appended to `TOOLS`;
scopes, consent and audit follow. Kit scopes should be `crm:read` /
`crm:write`, tool names `crm_*`.

## 5. Nav, settings, env vars, permissions

- **Nav:** `menuConfig` in `worker/core/views/components/NavBar.tsx`, keyed by role
  (`default`, `user`, `admin`), shared by the nav and the footer.
- **Config:** non-secret settings are `vars` in `wrangler.jsonc`; secrets and
  local overrides in `.dev.vars` (template: `.dev.vars.example`); production
  secrets via `wrangler secret put`. `worker/core/config/*.ts` parses them per
  request. There is **no `.env` / `.env.example`**. Types come from the
  generated `worker-configuration.d.ts` (`wrangler types`).
- **RBAC is config:** `ROLES_AVAILABLE`, `PERMISSIONS_AVAILABLE`,
  `ROLES_INHERENT` in `wrangler.jsonc` vars, parsed in
  `worker/core/config/auth.config.ts`.
- Other manual registration a feature needs today (from `AGENTS.md`): the
  `Resource` union, the `/dev` DB inspector table list (`worker/core/routes/dev.tsx`),
  `tests/ui-pages.test.ts`, and `STATIC_ROUTES` for public SEO pages.

**Plan impact:**

- Kit env keys go to `.dev.vars.example` (local) plus printed
  `wrangler secret put` / dashboard instructions, not `.env.example`.
- A kit's permissions (`crm.read`, `crm.create`, …) would otherwise need an edit
  to `wrangler.jsonc`, a template file. Proposed (E5): manifest `permissions`
  merged into the parsed auth config at runtime, and a widened `Resource` type.
- Nav entries need a `roles` field, since nav is per role.

## 6. Tests and scripts

- **Vitest 3** (`npm run test` = `vitest run`, config inside `vite.config.ts`).
  Default include picks up `**/*.test.ts`, so `kits/*/tests/*.test.ts` would run
  with the site's suite with no config change.
- `tsconfig.json` `include` lists `worker`, `examples`, `tests`, `scripts`;
  `kits/**/*` must be added so kits are typechecked.
- CI (`.github/workflows/ci.yml`): `npm ci`, template-only placeholder and
  version checks, `lint`, `format`, `build`, `test`. ESLint and Prettier run on
  the whole repo, so kit code must pass the site's lint and format.
- Repo scripts are **TypeScript run with `tsx`** (`scripts/template.ts`,
  `configure.ts`, …), not plain `.js`.
- Node 26 (`.node-version`), with `node:sqlite` and `zlib.crc32` available.
- Lockfile rule: regenerate with `npm install --package-lock-only` only
  (Cloudflare's `npm clean-install` breaks otherwise). Matters for installer
  step 6.

**Plan impact:** the installer should be `scripts/kit.ts` with
`"kit": "tsx scripts/kit.ts"`, matching `template.ts`. Node has **no built-in
zip reader**; proposed: a ~100-line reader on `zlib.inflateRawSync` (and the
matching writer with `deflateRawSync` + `zlib.crc32` for `pack` in
frug-starters). No new dependency. Semver: `scripts/template.ts` already has a
version comparator; a small range check (`>=`, `<`, `^`, `~`, exact) on top of
it avoids depending on the transitive `semver` package.

## 7. Version number

- `frugal.json` → `"version": "3.3.0"`. Every change is a release: CI requires
  the bump plus a `CHANGELOG.md` section; merging to `main` tags `v<version>`.
  (`package.json` `version` is a stale `0.1.0` and is not used.)
- In a site, `frugal.json` holds the template release it is built from, and
  `npm run template -- upgrade` keeps it current. That is the right value to
  check a kit's `frug` range against.

**Plan impact:** no new version field needed. The manifest example
`"frug": ">=1.4.0 <2.0.0"` becomes `">=3.4.0 <4.0.0"` (assuming the extension
points ship as minor release 3.4.0).

## Proposed extension points (Phase 1)

Each is generic: the template works unchanged with no kits.

| #   | Extension point                                                                                                                                                                                                                                                                                                                                                     | Template files touched                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| E1  | **Kit registry.** `kits/index.ts` (committed) exports `KITS: Kit[]`, written by `npm run kit sync` (and by `add`/`remove`) as static imports of each `kits/<name>/index.ts`. Template ships it empty. A kit's `index.ts` exports `{ manifest, routes?, tools?, nav? }`. Works under Vite, Vitest and Wrangler.                                                      | new `kits/index.ts`, `kits/.gitkeep`                                                       |
| E2  | **Manifest validator** (`worker/core/lib/kits.ts`, pure TS, shared by the worker and `scripts/kit.ts`): name/prefix rules, `frug` range vs `frugal.json`, duplicate name/prefix, tool-name prefix.                                                                                                                                                                  | new file                                                                                   |
| E3  | **Routes.** `app.tsx` mounts each kit's router at `routePrefix`, after `accessGate` and before `/api`, so kits get the renderer, gate, and auth. Duplicate prefixes, or a prefix that shadows a core route, throw at module load (a failed deploy/dev start, not a 500 per request).                                                                                | `worker/core/app.tsx`                                                                      |
| E4  | **Schema/migrations.** `drizzle.config.ts` schema becomes `["./worker/core/schema/*.ts", "./kits/*/schema/*.ts"]`. Tables prefixed `<name>_`, checked by the validator. Migrations generated and applied by the existing scripts.                                                                                                                                   | `drizzle.config.ts`                                                                        |
| E5  | **MCP and RBAC.** `TOOLS` appends kit tools (prefix `<name>_` enforced). `parseAuthConfig` unions manifest `permissions` into `PERMISSIONS_AVAILABLE`; manifest `grants` (e.g. `{ "user": ["crm.read"] }`) give default roles kit permissions without editing `wrangler.jsonc`. `Resource` widened to accept kit resources.                                         | `worker/core/mcp/tools/index.ts`, `worker/core/config/auth.config.ts`, `access.service.ts` |
| E6  | **Nav and bare-UI styles.** `getMenuItems` appends kit `nav` entries filtered by their `roles`. Layout wraps kit pages in a `data-kit` container, and `worker/index.css` gives classless elements inside it token-based defaults (headings, tables, forms, buttons, dialog), so a bare kit looks like the site in both themes and a restyle can drop the attribute. | `NavBar.tsx`, `Layout.tsx` or renderer, `worker/index.css`                                 |
| E7  | **Env check.** At first request (Workers have no boot hook), log one warning per missing `required` kit env key; `npm run kit doctor` reports the same from `.dev.vars`.                                                                                                                                                                                            | `worker/core/lib/kits.ts`                                                                  |
| E8  | **Tooling reach.** `tsconfig.json` include adds `kits/**/*`; Vitest already finds kit tests; `/dev` inspector lists kit tables from the registry; `tests/ui-pages.test.ts` iterates kit nav paths.                                                                                                                                                                  | `tsconfig.json`, `worker/core/routes/dev.tsx`, `tests/ui-pages.test.ts`                    |
| E9  | **`kits/_example`** (route, nav item, one table, one MCP tool) used only by tests. Kept out of the real registry; tests build a registry containing it, so a fresh site never ships it.                                                                                                                                                                             | new folder, new tests                                                                      |

Also needed: `npm run template -- upgrade` must leave `kits/` alone (add it to
`NOT_PATCHED`), since the folder belongs to the site.

## Changes to the plan this implies

1. Build-time registry instead of runtime discovery (section 1).
2. Kits ship Drizzle schema, not SQL migrations; no custom migration runner (section 3).
3. `.dev.vars.example` + `wrangler secret put` instead of `.env.example` (section 5).
4. Manifest gains `permissions`, `grants`, `nav[].roles`, `tables` (for collision
   checks without parsing TS), and `mcpTools` (names, same reason).
5. Installer is `scripts/kit.ts` run with `tsx`; zip read with `node:zlib`.
6. `frug` ranges are against `frugal.json` (3.x), not 1.x.
7. Installer `add` step 6 uses `npm install --package-lock-only` then `npm ci`, per the lockfile rule.

## Open questions for the owner

- **Q1.** OK with the registry file `kits/index.ts` being rewritten by the
  installer (it lives in the kit folder, not a template file)?
- **Q2.** OK with kits shipping Drizzle schema instead of SQL migrations?
- **Q3.** Should kit routes sit behind the access gate (proposed) and require a
  signed-in user by default, or leave guarding to each kit?
- **Q4.** `kit remove` and data: dropping tables means a `DROP TABLE`
  migration that hits production on the next deploy. Proposed default: **keep
  data** (leave a small `kits/<name>.retired/schema` stub so Drizzle does not
  drop), with `--drop-data` to opt in. This flips the plan's `--keep-data`.
- **Q5.** Should `_example` live in `kits/_example` (plan) or under
  `tests/fixtures/kits/_example` so it can never be picked up by a site's
  registry? Proposed: `tests/fixtures/`.
- Still open from the plan: kit order after CRM, licence wording, CI provider.
