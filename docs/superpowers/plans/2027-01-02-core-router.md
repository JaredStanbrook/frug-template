# Core router implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal** Run every site through worker/core/app.tsx and prove an upstream middleware change reaches bill-tracker without changing URLs.

**Architecture** Keep worker/index.ts responsible for Worker middleware. Core fixes application order and security rules. Reuse the existing site routes, profile registrations, renderer and views. Introduce only registrations backed by a failing compatibility test.

**Tech Stack** Hono, Wrangler D1, Vitest, scripts/template.ts and tests/utils/workerApp.ts.

**Spec** Frugal docs/router-ownership-design.md and bill-tracker docs/backend-review.md sections 2.4 and 6, docs/template-lessons.md entries 1a, 1b and 5. Baseline v8.2.0 at 077a674. Local verification complete. Publication pending approval.

## Cost and release

Propose 9.0.0 for required entry-point migration. Start from released 8.2.0 for characterization. Refresh the implementation branch after the Notes release and rerun the baseline. No Notes edits in this release. Stock sites retain defaults and run the upgrade suite. Custom routers require an inventory and a deliberate cutover. Bill-tracker bears the largest cost, including gate mapping, invitation analytics, custom admin views, routing order and browser-write policy. No URL, secret, schema, cookie or data migration planned.

## Review focus

- A roommate slug cannot shadow profile, kit, API, OAuth, assets or named admin paths.
- A live invitation grants only its creator's financial analytics. Revocation must take effect immediately.
- Public kit requests must never expand cross-origin browser write access.
- Existing gate modes, traffic links and owner-name fallback must survive migration.
- A change in shared middleware must be observable through the real Worker after an upgrade.

## Steps

- [x] Use the 8.2.0 full Worker fixture on stock Frugal and a disposable bill-tracker checkout. Record methods, status, redirects, access, headers and representative content for current URLs. Cover anonymous, roommate, user, admin, valid and revoked invitation sessions. Include /admin/traffic, /admin/analytics, /admin/access, /admin/logs, /profile, /a/:token, /:slug, /dev, /dev/json, OAuth, MCP, Notes, missing assets and kit paths.
- [x] In a temporary Frugal tag only, add a unique response header in shared application middleware for a profile request. Upgrade the unmodified bill-tracker fixture using `npm run template -- upgrade <version> --from <checkout>`. Assert the header is missing despite matching core trees. Keep the probe out of production releases.
- [x] Compare worker/site/app.tsx against worker/core/app.tsx. Move ordering, profile, auth, MCP and admin guard ownership to core. Preserve the existing renderer, presentation and profile registries. Replace duplicated site handlers with core handlers where parity tests allow. Keep a typed site configuration for legacy gate normalization, owner fallback, traffic segment and stricter browser-write policy. Check if existing config can supply each before adding a field.
- [x] Add only two route registrations if needed. One exact, guarded invitation analytics path after the gate and before admin dispatch. One late fallback after explicit routes. Reject collisions. Never provide arbitrary middleware insertion or a site-controlled auth bypass. Keep the normal admin route group guarded and preserve /admin/analytics for stock Frugal.
- [x] Rehearse the migration on a separate bill-tracker branch through scripts/template.ts. Detect custom entry points before advancing a pin. Provide an explicit migration path for recognized site overrides. Change the site entry point and registrations together. Never hand-edit bill-tracker core. Verify parity before retiring the duplicate router.
- [x] Create a second disposable tagged upgrade that changes only the probe value in core. Assert the new header through worker/index.ts with a real authenticated request, with no site edits between tags. Verify stock and customized sites, then retest the clean release without the header. Compare core trees, existing URLs, negative access tests, gate modes and kit browser writes.
- [x] Run lint, format, build, test, browser checks and kit install on both release trees. Check a stripped Frugal site. Document manual migration and rollback. Keep the release local. Rollback restores the prior router, registrations and compatible template version together, retaining the safety patches.

## Local evidence

Both stock and customized Worker fixtures matched their own baseline on 33
requests each. The temporary profile header was absent on the copied router,
then changed from probe1 to probe2 on both upgraded Workers. The example kit
and bill-tracker MCP fixture needed updated major bounds. The bill-tracker
upgrade also needed temporary restoration of four deleted Notes files because
the site retained other examples. See its docs/template-lessons.md.
