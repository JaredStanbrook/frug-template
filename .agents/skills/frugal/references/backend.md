# Backend: data, routes, auth

Everything under `worker/` that is not a view or a client component.

## Contents

- [Schema and validation](#schema-and-validation)
- [Migrations](#migrations)
- [Routes](#routes)
- [Responding to HTMX](#responding-to-htmx)
- [Services](#services)
- [Authentication](#authentication)
- [Authorisation](#authorisation)
- [Configuration](#configuration)
- [Testing](#testing)

## Schema and validation

Use one worker/features/<name>/schema.ts per feature. Include ownershipColumns, the owner index,
createInsertSchema, createSelectSchema, field refinements and inferred types.
Use derived subsets for forms. Coerce numeric strings and optional checkbox
values (on/true vs empty/absent). Never accept owner or timestamps from clients.

## Migrations

Follow root AGENTS.md for generation and deployment. npm run gen runs
drizzle-kit generate (including snapshots) and wrangler types. Apply locally
with npm run migrate:local. If only database requests fail, check migrations
(worker/core/lib/errors.ts). For incompatible changes add a column, backfill,
then retire old references.

## Routes

Use new Hono<AppEnv>() for typed c.env and c.var (db, auth, app, authConfig).
Apply shared guards with .use("*", guard) before list, new, create, edit,
update and delete routes. Follow Authorisation for each query and the
[worker htmx contract](../../../../worker/htmx.md) for browser writes.
Use the project zValidator with the form schema for JSON 400 errors. When
returning validation HTML, validate in the handler or use a route-specific
validator hook. Re-render with field messages and submitted values intact.
Plain forms may return 422. For HTMX, opt the form into swapping 422
validation HTML (see frontend.md HTMX).

## Responding to HTMX

`htmxResponse(c, title, fragment)` returns the fragment for
`HX-Request-Type: partial` and the full page otherwise. Full-page boost and
history restoration use the same layout as direct visits. For a specific
target, check `HX-Target` in `tag#id` format and vary by it.

| Helper                             | Use                                         |
| ---------------------------------- | ------------------------------------------- |
| `htmxResponse(c, title, fragment)` | GET whose view also works as a fragment     |
| `htmxToast(c, msg, { type })`      | Toast on _this_ response                    |
| `flashToast(c, msg, { type })`     | Toast that survives a `c.redirect(...)`     |
| `htmxRedirect(c, url)`             | Sets `HX-Redirect` — full client navigation |
| `htmxPushUrl(c, url)`              | Updates the URL bar during a swap           |
| `htmxTrigger(c, events)`           | Fires a client event                        |
| `isHtmxRequest(c)`                 | When you need to branch explicitly          |

Types are `"success" | "error" | "info" | "warning"`.

Create and update usually redirect (`flashToast` then `c.redirect`). Delete
usually returns an empty body with `htmxToast`, letting the `hx-swap="outerHTML"`
on the row remove it:

```tsx
htmxToast(c, "Thing deleted");
return c.body(null, 200);
```

To update something outside the swap target — a count in the navbar — render
that element with `hx-swap-oob="outerHTML"` in the same response.

## Services

Put logic in the feature’s service.ts when it is shared across routes or complex
enough to deserve its own tests. Keep feature persistence in services, including simple reads. See docs/feature-contract.md.

Existing services: `auth.service.ts` (login, registration, WebAuthn, TOTP,
sessions, audit logging), `roles.service.ts` (effective permissions, merging
role-inherited and direct grants, honouring expiry), `access.service.ts`
(per-row authorisation).

## Authentication

Configured entirely through `wrangler.jsonc` vars, in two settings kept apart
(`docs/sign-in.md`): `AUTH_METHODS`, the ways to sign in (password, passkey,
email code, sms code, PIN), and `AUTH_SECOND_FACTORS`, the extra security an
account can turn on (authenticator app, texted code, security key). Every
sign-in but a verified passkey ends in `completeSignIn`, which holds it for the
second step (403 `requireSecondFactor`) when the account has one. Disabled methods
disappear from the UI and their API routes return 404; you never delete code to
turn one off.

Read the session validation rules in architecture.md §5. Use auth.listSessions(userId),
revokeSession(id) and revokeAllSessions(userId, { except }). Sign-out revokes the
current row, password changes end other sessions, resets end all sessions
and lockout and still require the second factor. Keep tests/auth.test.ts coverage.

- Return SafeUser via Auth.toSafeUser() (validation uses safeUserFrom with
  preloaded access). Strip passwordHash, pin and totpSecret.
- Count every failed factor including step two. Lockout blocks valid credentials.
  Use the same error and dummy-hash verification time for unknown users.
- Match passkeys by both credential and account ID. Lowercase addresses with
  normaliseEmail for storage and comparison. Return sign-in and sign-up to
  safeNextPath(?next=).
- Keep assertPasswordPolicy and registration hints aligned. Preserve cost-tagged
  pbkdf2-sha256$rounds$salt$hash and rehash on successful sign-in when raised.
  Cap PASSWORD_HASH_ITERATIONS at 100,000 (Workers rejects more, Node accepts it,
  tests/crypto.test.ts pins it).
- Keep /verify-email and /verify-email/resend outside requireUser.

Preserve the root first-admin guard.

Brute force has two layers: `RATE_LIMITER` caps auth requests per IP at the
edge, and `MAX_FAILED_LOGIN_ATTEMPTS` locks the individual account. The second
matters more — an attacker can rotate IPs but not the target account.

### Email: password reset and confirming an address

Mail goes through Cloudflare Email Service: the `EMAIL` `send_email` binding
plus `EMAIL_FROM`, both read by `worker/core/services/email.service.ts`.
`sendEmail(env, message)` never throws; it resolves `false` when the message
could not go, and logs why. On localhost it prints the message instead, links
included. Never anywhere else: a reset link is a password, and Workers Logs
keeps what is logged. `emailFlowsAvailable(env)` says whether a flow that needs
email can work, and the pages use it to hide or explain themselves.

The links (`/reset-password?token=`, `/verify-email?token=`) are one-time
tokens in `verification_codes`, stored hashed, one live per account and type,
issued at most once a minute, spent by a `DELETE ... RETURNING` so a link
works once. They point at `ORIGIN`, never the request's Host header.
`/forgot-password` answers the same for every address and does its work in
`auth.afterResponse`, so neither the words nor the timing say whether an
account exists. Opening a confirmation link shows a button rather than
confirming, so a mail scanner's visit confirms nothing.

`REQUIRE_EMAIL_VERIFICATION` is enforced in the three guards: an unconfirmed
user is sent to `/verify-email`, which no guard covers. A new route that
should wait for a confirmed address needs nothing more than a guard.

To send another kind of email, build it with `linkEmail` (or any
`{ to, subject, text, html }`) and call `sendEmail(c.env, ...)`, after the
response where the user does not need the result.

To send many (a newsletter, reminders), call `sendEmailResult` instead. It
resolves `{ ok: true }` or `{ ok: false, code }`, where `code` is Email
Service's reason (`E_RATE_LIMIT_EXCEEDED`, `E_DAILY_LIMIT_EXCEEDED`, ...) or
`"not-configured"`, so the batch can stop at a limit instead of failing down
the whole list. `escapeHtml` is exported for building your own HTML part.

**Send exactly once.** A retry, a double click or two overlapping cron runs can
send the same email twice. Give the send a row with a unique key, insert it
first, and send only if the insert returned a row:

```ts
const [claimed] = await db
  .insert(sentEmail)
  .values({ kind: "reminder", bookingId })
  .onConflictDoNothing()
  .returning();
if (claimed) await sendEmail(c.env, message);
```

If a failed send should be tried again later, delete the row when `sendEmail`
returns `false`.

## Authorisation

Two layers answering different questions.

**Guards** — may this user reach this router?

```tsx
router.use("*", requireUser);
router.use("*", requireRole("admin"));
router.use("*", requirePermission("things.delete"));
```

Each answers an HTMX request with `HX-Redirect` and a normal request with a
302, so a rejected fetch behaves sensibly either way.

**`AccessControl`** — may they act on this row?

```tsx
access.authorize(user, "things", "update", existing.userId);
```

Admin bypasses. A `things.update.any` permission grants across owners. A plain
`things.update` additionally requires `user.id === ownerId`. Throws a 403
`HTTPException` on failure. Add each new resource to the `Resource` union in
`access.service.ts`.

**Scope reads in the query**, not after:

```tsx
.where(and(eq(thing.userId, user.id), isNull(thing.deletedAt)))
```

An unauthorised row should never be loaded. For a route where admins see
everything, make the clause conditional rather than dropping it:

```tsx
const isAdmin = user.roles.includes("admin");
.where(and(isAdmin ? undefined : eq(thing.userId, user.id), isNull(thing.deletedAt)))
```

## Configuration

`wrangler.jsonc` vars are strings; `config.middleware.ts` parses them into
typed objects once per request. Adding a var means adding it to `Vars` in
`worker/site/vars.ts` too, so it is typed at the call site.

RBAC vars: `ROLES_AVAILABLE`, `ROLES_DEFAULT`, `ROLES_RESTRICTED` (cannot be
self-assigned at registration), `PERMISSIONS_AVAILABLE`, and `ROLES_INHERENT`
in the form `role:perm,perm;role:*`. A `*` expands to everything in
`PERMISSIONS_AVAILABLE`.

Units: `SESSION_DURATION` and `LOCKOUT_DURATION` are **milliseconds**;
`JWT_EXPIRY` is **seconds**. Preserve duration checks in validateAuthConfig().

`validateAuthConfig()` catches structural mistakes — a default role missing
from `ROLES_AVAILABLE`, TOTP enabled with no issuer,
`REQUIRE_EMAIL_VERIFICATION` on with no way to send the email.

## Errors

Route handlers should not return a caught error's `message` to the client.
Drizzle wraps a D1 failure as `Failed query: <the whole SQL>` with the real
reason on `.cause`, so returning it verbatim hands out the schema and tells
the caller nothing — while the operator gets nothing in the logs either.

`worker/core/lib/errors.ts` handles both halves:

```ts
return c.json({ error: logAndSanitise("auth.register", error) }, 400);
```

It logs the flattened cause chain and returns either the deliberate message
(a plain `new Error("Email already registered")` from a service) or a generic
one for anything carrying a `cause` or SQL. The classification errs towards
generic, so the worst case is a vaguer message rather than a leak. Logs appear
in `wrangler tail` and in the dashboard under Workers Logs.

## Performance

The thing that dominates a Workers request is D1 round trips. The Worker itself
is fast; each query is a network hop, so latency is roughly "number of
sequential queries × round trip".

- **Never `await` independent queries in sequence.** Two `await`s in a row are
  two round trips; `Promise.all` makes them one wall-clock hop. This was the
  single biggest cost in this codebase — the auth path ran four sequential
  queries, one of them a duplicate, on *every* authenticated request. It is
  one batched request now.
- **`db.batch` sends several statements as one request — but never batch a
  join.** The session check batches the session, user, roles and permissions
  reads (`Auth.validateSession`): the user id is in the verified token, so
  none waits on another, and four hops become one. But drizzle reads D1 batch
  results by *column name*, so a select joining tables that share one (`id`,
  `created_at`, `user_id`) comes back with values in the wrong fields, and
  nothing errors. Batch single-table selects; run joins with `Promise.all`.
  The tests will not catch it: `createRealDb` batches through a different
  driver that maps by position.
- **Never bind a list of ids.** `inArray(col, ids)` binds one parameter per
  id, and D1 refuses a statement with more than 100. Fine for a page of 20;
  wrong for "all of this user's rows", which grows past it. Select by the
  same condition as a subquery instead, or page.
- **Fetch once and pass it down.** `RoleService.getRolesAndPermissions()`
  returns both halves from one query pair because both derive from the same
  tables; asking for them separately read `user_roles` twice.
- **Count the queries a page costs.** A list view that fetches rows and a
  count is two; if the count can come from the rows you already have, it is
  one. Beware a query inside a `.map()` — that is one round trip per row.
- **`c.var.auth.user` is already resolved** by the auth middleware. Re-reading
  the user in a route is a wasted query.
- **Indexes matter on the columns you filter by.** `ownershipColumns` gives you
  `userId`; add `index("thing_user_idx").on(table.userId)` for anything scoped
  by owner.

Client-side: everything the browser runs is one same-origin bundle, and the
theme uses system font stacks, so a page paints without waiting on any external
request. Keep it that way — a font CDN or a script tag reintroduces exactly the
blocking third-party dependency this avoids.

## Testing

Exercise configuration branches (e.g. multiple auth methods), not just routes.
Use tests/utils/fakeDb.ts only for rendering. Add the fixture array and table
case, matching join aliases. It ignores where clauses.
For auth, ownership, filtering or SQL semantics use createRealDb() from
tests/utils/realDb.ts (node:sqlite in memory with drizzle/*.sql, see
tests/auth.test.ts). For D1-specific checks use local D1:
`npx wrangler d1 execute DB --local --command "…"`.
