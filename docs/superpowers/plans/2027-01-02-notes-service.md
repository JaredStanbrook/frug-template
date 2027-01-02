# Notes service implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal** Move every Notes query and write into the feature service without changing HTTP, HTMX or MCP behavior.

**Architecture** Keep routing, validation and rendering in worker/features/notes/routes.tsx. Centralize action checks and owner-scoped persistence in service.ts. Keep MCP scope checks in the existing protocol layer.

**Tech Stack** Hono, Drizzle, D1 and Vitest.

**Spec** Bill-tracker docs/backend-review.md sections 1.1 and 2.3, docs/template-lessons.md sections 3 and 5. Baseline Frugal v8.2.0 at 077a674. Implemented locally. Publication pending approval.

## Cost and release

Propose 8.2.1 as an internal refactor. Sites without Notes should see no application changes. Stock Notes sites rerun tests. Custom Notes sites reconcile local route edits and any direct service imports. Inventory those callers before changing signatures. If adoption requires a breaking external contract, stop and reassess versioning. No schema, data, URL, role or config changes. Keep this release independent of routing.

## Review focus

- A user with action permission must never read or change another user's row.
- Admin and .any bypass action restrictions today, but Notes SQL still scopes records to the actor.
- Invalid edits must not disclose another owner's record through validation errors.
- A missing or deleted row must keep its current 404 response.
- Inline saves and deletes must preserve filter state, focus, ordering, toast and retarget behavior.

## Steps

- [x] Characterize current behavior in worker/features/notes/tests/notes.test.ts. Seed two users, live notes for each and a deleted note. Exercise empty results, existence checks, search, pinning, inline and full-page forms. Record missing permissions, admin, .any, validation errors, redirects and response headers. Run `npm run test -- notes.test` against the baseline.
- [x] Add failing direct service tests for reading an edit target, checking existence, changing and soft-deleting another owner's note. Assert no disclosure or mutation, including timestamps. Exercise the same IDs through routes and verify tools keep owner identity out of input. Include creation with an attempted owner override.
- [x] Have service.ts accept the authenticated actor from HTTP or verified MCP props. Reuse AccessControl.authorize for the existing action on each path. Preserve permission timing on invalid forms and grid refreshes. Keep create-button visibility consistent with current behavior. Make ownedBy private. Apply actor ID and isNull(deletedAt) in every SQL predicate, derive inserts from the actor, use returning and report zero matches.
- [x] Move the empty-state query, edit load, invalid-edit lookup, update and soft delete from routes.tsx. Keep existing list and create behavior. Adapt tools.ts without changing tool schemas or scopes. Verify no Notes SQL remains outside service.ts and tests.
- [ ] Run the focused tests, full Worker login test and `FRUG_BROWSER_TEST=1 npm run test -- notes.test` after building. Check native and HTMX forms. Run lint, format, build, test and both stripped-site CI variants. Rehearse upgrade from 8.2.0 with Notes retained and removed. Confirm removal stays removed.
- [ ] Once approved, release separately with frugal.json and CHANGELOG.md. Revert the service and callers together if parity fails. No database rollback.
