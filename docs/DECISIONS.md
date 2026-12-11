# Decisions

One line each: date, decision, why. Newest last. Owner-approved contract
decisions are marked (owner).

- 2026-12-10 — Kits are wired through a generated `kits/index.ts` of static imports, not runtime discovery (owner). Workers have no filesystem, and deploys are bundled by Wrangler, not Vite.
- 2026-12-10 — Kits ship Drizzle schema in `kits/<name>/schema/`; `npm run gen` writes the site's migration (owner). One migration history per site; no second runner.
- 2026-12-10 — Kit routes sit behind the access gate; manifest `public` opens paths (owner). Webhooks and booking pages must be reachable.
- 2026-12-10 — `kit remove` keeps data by default; `--drop-data` asks for the kit name (owner). Dropping is a production `DROP TABLE` on next deploy.
- 2026-12-10 — The test kit lives in `tests/fixtures/kits/example`, named `example` (owner: location). Can never reach a site's registry; `_` is not allowed in kit names.
- 2026-12-10 — `routePrefix` must equal `/<name>`. One namespace rule for routes, tables, tools, env; nothing to collide.
- 2026-12-10 — Kit names are 2–31 lower-case letters/digits, no hyphen or underscore. The name becomes `NAME_` env vars and `name_` tables, where `-` is invalid and `_` is ambiguous.
- 2026-12-10 — A kit name equal to a core first path segment is rejected (`RESERVED_SEGMENTS`, tested against the app's real routes). Prevents shadowing core pages.
- 2026-12-10 — `public` paths match the path and everything under it. Matches how a webhook or booking area is laid out.
- 2026-12-10 — Unknown `kit.json` fields are an error. A typo (`rotuePrefix`) would otherwise be silently ignored.
- 2026-12-10 — The worker throws at module load on an invalid kit set. Stops dev, tests and deploy rather than failing per request.
- 2026-12-10 — Kit nav items without `roles` show to every signed-in user; `"default"` in `roles` shows signed out. Mirrors `menuConfig`.
- 2026-12-10 — Kit permissions/grants are merged into the parsed auth config at runtime (`withKitAuth`), not written into `wrangler.jsonc`. No template file edits; `admin:*` picks them up.
- 2026-12-10 — `Resource` in `access.service.ts` widened with `(string & {})`. Kits authorize against their own name without editing the union; core names keep autocomplete.
- 2026-12-10 — MCP tool names, scopes and permissions are checked against the manifest at load (`<name>_`, `<name>:`, declared permissions). Enforces namespacing in code, not just in kit.json.
- 2026-12-10 — Missing required kit env vars warn once per isolate on the first request. Workers have no boot hook.
- 2026-12-10 — Bare kit HTML is styled inside `<main data-kit>` with zero-specificity `:where()` rules in `worker/index.css`. Any class a site adds wins; one attribute to remove to take over.
- 2026-12-10 — Kit tables listed in `kit.json` and passed as Drizzle tables in `index.ts`; the `/dev` inspector shows them. Lets the installer check collisions without running TypeScript.
- 2026-12-10 — `kits/` added to `npm run template -- upgrade`'s skip list. The folder belongs to the site.
- 2026-12-10 — `docs/kits.md` written now as a short contract; Phase 6 expands it. Code already points to it.
- 2026-12-10 — `tests/ui-pages.test.ts` not extended for kit nav; `tests/kits-example.test.ts` covers kit pages, and each kit ships its own tests. Template has no kits to iterate.
- 2026-12-10 — Bare-kit CSS not screenshotted in Phase 1 (no kit page signed-in to shoot); checked with the CRM in Phase 4. Avoids a throwaway auth setup now.
- 2026-12-10 — Installer logic in `scripts/lib/kit.ts` behind an injectable `exec`; `scripts/kit.ts` only parses arguments. Lets tests fake npm/Wrangler and force failures to prove rollback.
- 2026-12-10 — Zip read/write with `node:zlib` only; no Zip64 or encryption; fixed timestamps. No dependency; same files give the same SHA-256.
- 2026-12-10 — `add` runs `npm run typecheck` before migrating. Catches a kit that does not compile against this site, then rolls back.
- 2026-12-10 — `remove` runs `npm run typecheck` and rolls back if the site's own code still imports the kit. Removing must not leave a broken build.
- 2026-12-10 — Kit settings go to `.dev.vars.example` in a marked block; `.dev.vars` is never touched. It is the student's file; the installer prints what to fill in.
- 2026-12-10 — A kit dependency the site already has is accepted when the installed version satisfies the kit's range; otherwise refused. Never changes a version the site chose.
- 2026-12-10 — Keep-data `remove` moves `schema/` + `kit.json` to `kits/_retired/<name>/`, which Drizzle still reads; schema files may only import within `schema/`, `drizzle-orm`, `@server/*` (checked on add). No DROP migration is generated.
- 2026-12-10 — `--drop-data` confirmation also accepts `--confirm <name>`. CI and scripts have no terminal to type into.
- 2026-12-10 — The CLI also reads `npm_config_dry_run` (etc.). `npm run kit add x.zip --dry-run` without `--` gives the flag to npm; ignoring it would turn a dry run into an install.
- 2026-12-10 — Sub-command output (npm, Wrangler) is hidden unless the step fails, then its last 25 lines are shown. Readable by a non-developer.
- 2026-12-10 — `remove` deletes only packages the kit added (per `kits.lock.json`), still at the range it added, and wanted by no other kit.
- 2026-12-10 — Template tests that list exact tools/scopes/registry mock `kits/index` to empty; installer tests build a temp site from scratch. A site's installed kits never fail the template's suite.
- 2026-12-10 — The frug-template CI `kit-install` job (plan Phase 5) was added with Phase 2. It is the real-command check for the installer.
- 2026-12-10 — Kit element styles are `[data-kit] :where(x)` (one attribute of weight), not zero-specificity `:where()`: in the same base layer the template's bare element rules won. Tailwind classes still win via the utilities layer.
- 2026-12-10 — The installer runs `npx wrangler types` before typecheck only when `worker-configuration.d.ts` is missing: the file is generated, not committed, and a fresh site may never have built.
- 2026-12-10 — MCP tool context gains `app` (the parsed AppConfig), not just a time zone: one generic hook, and kits need locale, currency and origin too. Owner approved the contract addition (3.6.0).
- 2026-12-10 — Ported "add sign-in methods to an existing account" from a site into the template (3.7.0). Left out guest accounts: the template has none, so the guard is "account has an email".
- 2026-12-11 — Ported guest accounts from a site into the template behind `GUESTS_ENABLED` (default "false", 3.8.0). Kept: the guest row, `/m/<token>` link sign-in, guest-to-account at /register, the link's guards and log redaction. Left out: the site's Twilio code step and texts (the template has no SMS; the site delivers the link and can add a second step) and its booking UI (the template has no guest form; site code calls `auth.createGuest`).
- 2026-12-11 — A guest's link is open through ACCESS_GATE (`/m/` in OPEN_PREFIXES), like emailed links: it may open in a browser the gate has never seen.
- 2026-12-11 — Guest phone matching strips spaces, brackets, dots and dashes only; no country-code rewriting (the site's `+61` handling was Australian).
- 2026-12-11 — `m` joins RESERVED_SEGMENTS (guest links). No shipped kit uses it, so no kit changes.
