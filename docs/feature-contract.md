# Feature boundaries and retirement

## Adopting 9.1 from 9.0

Start from a clean site branch. Use the new updater for a site that removed
Notes but kept other examples. An absent Notes directory and schema stay
absent. A site that kept only some Notes files must review those paths in the
merge. Never resolve a schema conflict by dropping a populated table.

```sh
git switch -c upgrade/feature-contract
release=$(mktemp -d)
git clone --branch v9.1.0 https://github.com/JaredStanbrook/frug-template.git "$release"
node "$release/scripts/template.ts" upgrade 9.1.0 --from "$release"
diff -qr "$release/worker/core" worker/core
npm run gen
npm run lint && npm run format && npm run build && npm run test
```

Expect no new SQL from these changes. Review the staged patch before committing.
Custom session validators should use the ISO timestamp columns lastSeenAt,
expiresAt and reauthAt. The obsolete secretHash and lastActivityAt fields
are absent. Existing cookies and session rows need no conversion.

Only the issuing admin can now list or revoke an invitation. Check for links
with missing creators before rollout. Existing links keep their expiry and
gate policy. An invitation without a creator cannot open financial analytics.
Admin logs and traffic reports remain site-wide. Custom report callers must
supply the authenticated context.

## Supported feature imports

Use the paths below under worker/core, via @server or relative imports.
The boundary test checks executable feature files, including literal dynamic
imports and local re-exports. Keep tests in the feature's tests directory.

| Module                                                              | Purpose                                                                 |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| types                                                               | Db and Actor in services, AppEnv in adapters                            |
| schema/common                                                       | timestampColumns, ownershipColumns and ownerRelation(one, table.userId) |
| services/access.service                                             | AccessControl for actions, adminId for admin-only operations            |
| services/access-gate.service                                        | gateMode and liveLink for verifying an invitation                       |
| kits                                                                | reservedSegment for top-level routes                                    |
| lib/kits                                                            | Kit interfaces and manifest rules                                       |
| lib/crypto                                                          | generatePin, hashPassword and verifyPassword                            |
| lib/dates                                                           | Calendar calculations in the site timezone                              |
| lib/validator and lib/htmx-helpers                                  | HTTP validation and responses                                           |
| middleware/guard.middleware and middleware/browser-write.middleware | Route and origin guards                                                 |
| mcp/tools/define                                                    | Tool definitions and authenticated tool contexts                        |
| views/lib/utils                                                     | Presentation formatting in views                                        |

Keep the Worker mounted on core/app and register site additions through the
[router guide](upgrade-9.md). Never mount a second privileged handler in site.
Pass an authenticated actor or verified grant from the adapter to each
service operation. Never accept an actor from the form. An admin or .any
permission can pass AccessControl without owning a row. Always include the
owner ID in SQL when data is owner-private, even after authorization.
Check both sides of owner-scoped joins and deny missing or inactive grants.
Return finished results and safe projections. Keep request context, view
imports and cookie transport out of feature services.

Core auth, roles, session management, consent recording and guest operations
are privileged implementation details. Use their guarded endpoints. Recent
authentication, consent, guest verification and account deletion hooks belong
to those flows. Do not call their underlying methods from feature code.
Role grants come from configuration plus direct grants. The presence of a
role_permissions table is not a permission assignment API.

The static checks cover literal module paths and conventional database calls.
Computed imports, indirect calls and runtime authorization require review and
direct service tests with a second owner. Verify each registration in the
real Worker, including a reserved URL, a rejected write and a revoked grant.

## Retiring a feature

1. Inventory its routes, permissions, tools, navigation, inspector tables,
   page fixtures, background tasks and schema exports. Remove executable
   registrations and tests tied to the retired behavior.
2. Keep its Drizzle tables, indexes and foreign keys exported through
   worker/site/schema.ts. Keep the site's migration history. For Notes,
   `npm run strip-examples` retains the schema by default. For a kit, keep its
   retired schema under kits/_retired. Run `npm run gen` and require no drops.
3. Check a populated local copy with foreign keys enabled. Assert parent and
   child counts, account deletion behavior and `PRAGMA foreign_key_check`.
   ownershipColumns cascades on user deletion. Soft deletion alone cannot
   protect these rows. Use an explicit retention rule and a database veto
   for records that must survive.
4. Only after a separate data deletion decision, export the required records
   and test recovery. For Notes the explicit option is `--drop-notes`.
   Generate and inspect the migration for unexpected changes. Test migration
   and recovery on disposable data before any live rollout. D1 migrations
   are forward-only. A Git revert cannot restore deleted data.
