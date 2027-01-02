# One application router

**Status** Implemented for 9.0.0. See [migration](upgrade-9.md).

## Problem

A site can upgrade every core file and still run a copied application router.
Before 9.0.0 bill-tracker mounted worker/site/app.tsx. Both sites now mount worker/core/app.tsx.
The inspector patch reached both applications because the shared handler owns
its check. A fix limited to the core profile route would previously have reached only Frugal.

## Decision

Make worker/index.ts mount worker/core/app.tsx in every site. Core composes
the middleware and routes in a fixed order. Sites register feature routers
and supply configuration through worker/site/routes.ts and existing site
modules. Keep site views and feature services independent of the change.

Preserve these boundaries in the shared router.

1. The Worker owns secrets, canonical URLs, config, database and authentication.
   Normalize legacy gate variables and owner display defaults in site config
   before gate evaluation. Avoid changing the request environment later.
2. Core mounts SEO, the gated inspector and MCP protocol endpoints. Core owns
   browser-write policy. Preserve the template's narrowly scoped machine hook
   exception for registered kits. Let sites disable it, as bill-tracker needs.
   Sites cannot add arbitrary paths to the exception.
3. Core applies the renderer and access gate before protected pages. Continue
   using the site renderer and profile sections. Core owns the profile route,
   sign-in, consent, cookies, guest paths and API guards.
4. Keep admin feature registrations behind the admin guard. Make the traffic
   page segment configurable, defaulting to analytics. Bill-tracker uses traffic.
   Permit a distinct invitation-enabled analytics route at the exact configured
   path, behind the gate and before the admin wildcard. Require admin or a live
   invitation and derive the owner from that grant. Reject path collisions at
   startup. Do not expose an unrestricted pre-admin middleware slot.
5. Keep ordinary feature routes in the current siteRoutes registration.
   Reserve an optional final router for slug lookups, after explicit profile,
   kit, API and auth routes. Unknown slugs fall through to the asset handler.

## Migration and cost

Treat mandatory entry-point changes as a major release. Existing sites using
core defaults need no additional route registrations. Sites with copied routers
must inventory local changes and translate each into a supported registration.
The upgrader should flag a custom entry point or mount and leave the site pin
unchanged until the owner resolves the differences. Never overwrite a custom
router automatically.

Pilot with stock Notes and bill-tracker. Capture behavior before migration.
Register bill-tracker's gate mapping, renderer, owner default, traffic segment,
invitation analytics and roommate fallback. Switch the import in one commit.
Remove the duplicate router only after the parity suite passes. No schema,
cookie, deployment variable or data migration is planned.

## Acceptance and rollback

Use the full Worker fixture on both sites. Record status, redirect location,
authorization and relevant response content for signed-out, admin, ordinary
user, valid invitation and revoked invitation requests. Include profile,
admin traffic, financial analytics, Notes, roommate slugs, missing assets,
the inspector, MCP and cross-origin writes. Cover both gate formats and a kit
webhook with and without browser headers. Reject invitation access to adjacent
admin paths. Confirm a slug cannot shadow a reserved route.

Finally, change a core-only profile response in a temporary tagged release.
Upgrade both fixtures without touching site code. Require the new response
through each Worker entry point and verify site-specific routes still work.
A core tree comparison alone cannot satisfy this test.

If parity fails, revert the entry-point and registration commit together.
Keep the current inspector handler and PIN and bill safety fixes in place.
