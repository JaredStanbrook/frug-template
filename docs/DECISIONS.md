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
