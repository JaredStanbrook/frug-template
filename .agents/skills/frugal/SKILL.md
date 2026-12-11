---
name: frugal
description: 'Build, configure and style apps on the Frugal Cloudflare Workers template (Hono + server-rendered JSX + HTMX + D1/Drizzle, Tailwind theme tokens). Use this skill for BOTH jobs it covers. First, turning a fresh copy of the template into a real site — trigger on "I want to build X with this", "set up this repo", "new site from this template", a pasted app brief, or any mention of wiring D1, KV or R2. Second, all ongoing work — adding a page, route, form, table, migration, nav link, auth or permission rule, and every visual or CSS change however small ("restyle this", "change the colours", "make it look better", "add a dashboard", dark mode). Also SEO: titles, meta descriptions, sitemap, redirects, share images, schema, page speed, audits. It covers the exact template-to-app procedure, how to wire each binding, the frontend/backend split, the registration steps a feature needs in order to be reachable, and the theme-token rules that keep light and dark working — all easy to miss and tedious to debug afterwards.'
---

# Building on the Frugal template

A single Cloudflare Worker that server-renders every page. Hono routes it, JSX
renders it, HTMX swaps fragments, D1 + Drizzle store it, and Tailwind theme
tokens style it. There is no separate frontend app to deploy and no client
router — the server is the application.

Read `architecture.md` in the repo root for the request lifecycle. This skill
is about _how to add to it_ without breaking the parts that are already right.

## First: is this still the template?

Check before doing anything else, because the answer changes what you do:

```bash
grep -in "change.me\|0000000\|frug-app\|frugal-template-db\|0d98fddd\|70192fe3\|frugal.stanbrook" wrangler.jsonc | grep -v ":\s*//"
```

**Any hit outside a comment** means this repo has never been configured. Do not
start writing features — read `references/new-site.md` and follow it from the
top. It covers getting a brief, choosing which of D1/KV/R2 the app needs,
configuring the repo, modelling the domain in one migration, and stripping the
example feature. Skipping it produces an app that builds locally and cannot
deploy, because its bindings point at placeholders.
An owner who wants the site as it comes, or with a starter kit, takes its
short path ("As it is, with a starter kit"). A starter kit is a
`frug-kit-<name>-<version>.zip`: install it with `npm run kit add`, never by
copying files (`docs/kits.md`).

**No hits** means this is a real site. Carry on with the rest of this file.

One thing that holds in both cases: **never configure the template repository
itself.** Real ids belong in the repo made *from* the template. A configured
template hands the next site someone else's database, and its first deploy
migrates live data.

The one exception is deliberate: the template runs as a public demo, so its
D1 (`frugal-template-db`, `0d98fddd-…`) and KV (`70192fe3…`) entries hold the
demo's real ids, and its domain is `frugal.stanbrook.me`. They are placeholders for every other purpose — the check
above matches them, and `npm run configure` replaces them. A site that still
carries them shares the demo's database and sessions, so they must never
survive into a real site. Any *other* real id in the template repo is a
mistake; say so rather than building on it.

## Four things that matter most

These are the mistakes that cost the most time, in order:

1. **Style with theme tokens, never raw colours.** `bg-base-100`, not
   `bg-white`. A raw colour looks fine in whichever mode you happened to
   test and is unreadable in the other. See "Styling" below — this is
   non-negotiable in a way the other rules are not, because it silently
   produces broken output rather than an error.
2. **A new feature has to be registered in several places** or it renders
   but is unreachable. See the checklist below.
3. **Scope every query by owner** in the `where` clause, not in a check
   afterwards. An unauthorised row should never be loaded.
4. **Run `npm run build` before you finish.** It generates types, typechecks
   and bundles. It catches the class of error — a view importing something a
   route no longer passes — that this architecture makes easy to create.

Then read the next section, because the build catches none of it.

## Traps that produce no error

Everything here typechecks, lints clean, renders without throwing, and is
wrong. Each one shipped at least once. Most now have a test — but those tests
only cover the template's own pages, so the habit is what protects your code.

**An interpolated Tailwind class name does not exist.** Tailwind builds CSS by
scanning source for _complete_ class names, so `grid-cols-${n}` is never
generated and the rule silently does nothing. Worse, in a plain JSX attribute
(`class="grid-cols-${n}"` — double quotes, no braces) there is no interpolation
at all, and the literal text `${n}` goes into the markup. Write whole class
names and map a value onto them:

```tsx
const gridColsFor = (n: number) => (n >= 3 ? "grid-cols-3" : "grid-cols-2");
```

Caught by "renders no unevaluated template interpolation" in
`tests/ui-pages.test.ts`. Note what let the original survive: the broken
element only rendered with more than one auth method enabled, and the tests
configured one. **A branch no test configures is untested** — vary the config,
not just the route.

**A pale palette tint has no dark-mode counterpart.** `bg-emerald-100
text-emerald-800` reads perfectly in light mode and is dark-on-dark the moment
the theme flips. Reach for a semantic token: `success` and `warning` exist
alongside `primary` and `error` so status UI never needs the palette.
Caught by `tests/conventions.test.ts`.

**A hover-only control does not exist on a phone.** `opacity-0
group-hover:opacity-100` on the only button that performs an action means a
touch user can never reach it. Fine for decoration, never for the only path to
an action. Interactive targets are `h-11` (44px) — which is why the template
has no `h-9` buttons left. Also caught by `tests/conventions.test.ts`.

**A missing secret fails on the success path only.** `setSignedCookie` throws
on an undefined secret, and only a successful sign-in sets a cookie — so a
_wrong_ password gave a clean error page and the _right_ one an opaque 500. It
reads as "valid credentials are being rejected" and sends you into the hashing
code, nowhere near the cause. `requireSecrets` now refuses to serve anything
without `JWT_SECRET`, with a page naming the fix. Never reintroduce a fallback
like `env.JWT_SECRET || "default"`: signing sessions with a literal that ships
in public source lets anyone mint one, and nothing looks wrong. Caught by
`tests/secrets.test.ts`.

**`JWT_SECRET` must be a Secret, not a _Build_ variable.** A Build variable
exists only while the build runs and is `undefined` at runtime, while looking
perfectly set in the dashboard. Secrets apply immediately — no redeploy.

**A delete that changed nothing still reports success.** Drizzle's `update`
resolves happily when the `where` matched no rows, so a route that ignores the
result returns 200, HTMX swaps the card away, and the row is back on refresh.
Use `.returning()` and act on an empty result:

```ts
const changed = await db.update(note).set({ deletedAt: now })
  .where(and(eq(note.id, id), isNull(note.deletedAt)))
  .returning({ id: note.id });
if (changed.length === 0) { /* say so; do not swap it away */ }
```

**`tests/utils/fakeDb.ts` ignores `where` clauses.** It is a shape stub for
render tests and nothing more: it returns the same rows whatever you ask for,
so "the wrong password is refused" or "you cannot read someone else's row"
passes against it no matter how broken the query is.

Use `tests/utils/createRealDb()` for anything where the point _is_ the `where`
— auth, ownership scoping, filtering. It applies the real `drizzle/*.sql`
migrations to an in-memory SQLite through `node:sqlite`, so the schema under
test is the one that ships, and it needs no dependency and no running Worker.
`tests/auth.test.ts` is the worked example.

**A summary seeded from the child table hides its empty members.** Building a
per-owner view from child rows drops every owner that has none, so a freshly
added one reads as "nothing here yet". Seed from the canonical table and left
join the children.

**A batched join returns the wrong values.** `db.batch([...])` on D1 is read
back by column name, so a joined select whose tables share a column name
(`id`, `created_at`) lands values in the wrong fields, silently. Batch only
single-table selects; send joins with `Promise.all`. `createRealDb` batches
through another driver, so no test here catches it. See `references/backend.md`.

**Content sits under the fixed header** unless `<main>` carries the offset
(`pt-14`). A page that wants no nav sets `bare` on its meta rather than
fighting the padding.

One habit covers most of these: **open the page in a real browser before
calling it done** — both modes, and at 390px wide. Playwright is available.
The tests render HTML; they never look at it.

## Pages open on their content

Every site has one thing people come for — a shop's collection, a team's
fixtures, a user's list of jobs. The brief names it ("The one thing"); if it
does not, ask before building the home page.

- **The home page opens on that thing.** The first element under the nav is
  the content itself, with at most a short title over it. No hero: no big
  heading, sentence about the site and call-to-action button in front of
  what the button would lead to.
- **Every other main page does the same.** A page's title names it in a few
  words ("Orders", "Made to measure"); its content starts right under that.
  No slogan as a heading, no intro paragraph restating the nav.
- **The nav carries the wayfinding.** Sections and categories live there, so
  pages do not need filter bars and "browse" buttons to reach each other.
- **Words name things; they do not sell them.** If a page needs a paragraph
  to explain itself, the layout is wrong.

`worker/views/notes/` shows the shape: a one-line title, then the content.
The template's own `Home.tsx` is only a name and a tagline, because the
template has no content to open on. A real site replaces it.

## Designing

**A new page, a new site look or a big restyle goes through the two-stage
design workflow** (the `design` skill). `PRODUCT.md` is the design side
of the owner's brief (`design/brief.md`), written by the agent from it at
setup (`references/new-site.md`, Step 0); the owner never writes it. Stage 1
explores in a static `_sandbox/` from `PRODUCT.md` alone, in a fresh context
(a subagent where the harness has one) that never reads the starter UI, and
stops for approval with screenshots and `DESIGN.md`.
Stage 2 ports the approved sandbox into Hono JSX, HTMX, Lit islands and the
GSAP lifecycle manager. Never skip the gate between them. Precedence between
`PRODUCT.md`, `DESIGN.md`, accessibility and the design skills is in the root
`AGENTS.md`.

A small change to an existing page follows the loop in
`references/design.md`. It reads the brand from `design/brand.md`, picks the
page's recipe from `references/patterns.md`, studies references the owner
chose from `design/references/`, then finds before it builds: it searches
component libraries (HyperUI, daisyUI, Flowbite, Preline) with
`npm run find`, adapts the best fit into tokens, and falls back to the
template's own sections in `examples/` (`references/discovery.md`). Then it
screenshots and checks against a checklist. Ask for the change directly (no
command), and the `design-review` skill gives a read-only second look. The commands
behind it are `npm run brand`, `npm run ref`, `npm run find` and
`npm run shots`.

## The split

**Backend — runs in the Worker:**

| Path                 | Holds                                                          |
| -------------------- | -------------------------------------------------------------- |
| `worker/index.ts`    | Entry: CORS, global middleware, error handling                 |
| `worker/app.tsx`     | The router. Feature routers are mounted here                   |
| `worker/routes/`     | Route handlers, grouped `web/` `api/` `admin/` + feature files |
| `worker/services/`   | Business logic worth testing on its own                        |
| `worker/schema/`     | Drizzle tables + the Zod validators derived from them          |
| `worker/middleware/` | config, db, auth, guards, the SSR renderer                     |
| `worker/config/`     | `app.config.ts` (branding), `auth.config.ts` (auth + RBAC)     |
| `worker/lib/`        | crypto, `htmx-helpers`, `dates`, formatting, `seo`             |

**Frontend — two different things, don't confuse them:**

| Path                 | Runs                                      | Use for                                                                                                    |
| -------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `worker/views/`      | **On the server.** Hono JSX → HTML string | Every page and fragment. No `useState`, no browser APIs, no data fetching — pure functions of props        |
| `worker/components/` | **In the browser.** Lit custom elements   | Only what the server genuinely cannot do: WebAuthn ceremonies, theme persistence, modal open/close, toasts |

Default to `views/`. Reach for `components/` only when you catch yourself
needing browser state — this is a server-rendered app and keeping it that way
is what makes it fast and simple.

Aliases: `@server/*` → `worker/*`, `@views/*` → `worker/views/*`,
`@components/*` → `worker/components/*`.

## Styling

The theme is daisyUI's colour variables (`--color-base-100`,
`--color-primary`, …), defined directly in `worker/index.css`: light on
`:root`, dark on `.dark`, and `<theme-provider>` toggles the class before
first paint. Tailwind's colour classes (`bg-base-100`, `text-base-content/70`)
and daisyUI's components (`d-btn`, prefixed `d-`) both read them.

**Use the semantic token, not the colour you have in mind.** Every token has a
light and a dark value, so token-styled UI adapts for free. A hardcoded colour
does not, and only `tests/conventions.test.ts` will warn you.

| Need               | Use                                             | Never                                    |
| ------------------ | ----------------------------------------------- | ---------------------------------------- |
| Page background    | `bg-base-200`                                   | `bg-white`, `bg-gray-50`, `bg-slate-900` |
| Body text          | `text-base-content`                             | `text-black`, `text-gray-900`            |
| Panel / card       | `bg-base-100 text-base-content`                 | `bg-white shadow`                        |
| Secondary text     | `text-base-content/70`                          | `text-gray-500`                          |
| Subtle fill        | `bg-base-300`                                   | `bg-gray-100`                            |
| Main action        | `bg-primary text-primary-content`               | `bg-blue-600 text-white`                 |
| Hover / highlight  | `hover:bg-base-300 hover:text-base-content`     | `hover:bg-gray-100`                      |
| Delete / error     | `text-error`, `hover:bg-error/10`               | `text-red-600`                           |
| Hairline / divider | `border` (its default colour is the ink at 12%) | `border-gray-200`                        |
| Form field edge    | `border-base-content/50`                        | `border-gray-300`                        |
| Focus ring         | `focus:ring-2 focus:ring-primary`               | `focus:ring-blue-500`                    |
| Popover / dropdown | `bg-base-100 text-base-content`                 | `bg-white`                               |
| Chart series       | `text-chart-1` … `chart-5`                      | arbitrary hexes                          |

Opacity modifiers on tokens are encouraged — `bg-primary/10`, `bg-base-300/50`,
`border-error/20` — they stay theme-correct.

Corners come from `--radius-field` (`rounded-lg` equals it), and fonts and
shadows are tokens too (`shadow-sm`, `font-sans`). A daisyUI colour needs a
value in both `:root` and `.dark`; one missing from either keeps the other
mode's value. Only add a colour outside daisyUI's set if a genuinely new role
appears, and register it with `@theme inline reference` as `chart-*` is
(`references/styling.md`, "Choosing a token").

To restyle the whole app, change the values in `worker/index.css`. Do not
sprinkle overrides through components. Full detail, including how to add a
third theme: `references/styling.md`.

## Adding a feature

`worker/schema/note.schema.ts`, `worker/routes/notes.tsx` and
`worker/views/notes/` are a complete worked example — schema, validation,
guarded routes, ownership checks, HTMX fragments, soft deletes. **Read those
three files before writing a new feature** and copy their shape; it is faster
and more consistent than inventing one.

1. **Schema** — `worker/schema/<feature>.schema.ts`. Drizzle table, spread
   `ownershipColumns` for `userId` + timestamps, add `deletedAt` for soft
   deletes, derive Zod schemas with `drizzle-zod`, export the inferred types.
2. **Migration** — `npm run gen`. Never hand-edit files in `drizzle/`.
3. **Views** — `worker/views/<feature>/`. Pure functions of props. Give every
   fragment HTMX can target a stable `id`.
4. **Route** — `worker/routes/<feature>.tsx`. Guard, validate, authorise,
   respond.
5. **Register it** — see below.
6. **Verify** — `npm run build && npm run test`.

### Registration checklist

A feature that renders but is invisible is almost always a missed line here:

- [ ] `worker/app.tsx` — mount the router (`.route("/things", thingsRoute)`)
- [ ] `worker/views/components/NavBar.tsx` — add to `menuConfig` under each
      role that should see it, or there is no way to navigate to it
- [ ] `wrangler.jsonc` — add permission strings to `PERMISSIONS_AVAILABLE`
      and grant them in `ROLES_INHERENT`
- [ ] `worker/services/access.service.ts` — add the resource to the
      `Resource` union, or `authorize()` will not typecheck
- [ ] `worker/routes/dev.tsx` — add the table so it shows in the inspector
- [ ] `tests/ui-pages.test.ts` — add the new paths
- [ ] Public page? Set `title` and `description` in `c.render`, and add it to
      `STATIC_ROUTES` in `worker/routes/seo.ts`. Behind a guard? Leave it out of
      the sitemap. See `references/seo.md`
- [ ] Client-side element? Register it in `worker/components/main.ts` or it
      never loads: a top-level import if most pages render it, or an `ISLANDS`
      entry per tag if only a few do
- [ ] Should agents reach it? Add MCP tools: see "MCP tools" below

### Routes

```tsx
export const thingsRoute = new Hono<AppEnv>();
thingsRoute.use("*", requireUser); // guards the whole router

thingsRoute.get("/", async (c) => {
  const user = c.var.auth.user!;
  access.authorize(user, "things", "read");

  const things = await c.var.db
    .select()
    .from(thing)
    .where(and(eq(thing.userId, user.id), isNull(thing.deletedAt)));

  return htmxResponse(c, "Things", <ThingListPage things={things} />);
});
```

`htmxResponse(c, title, fragment)` returns the bare fragment to an HTMX
request and the full page otherwise, so one handler serves a swap, a refresh
and a shared link.

Two authorisation layers, answering different questions: guards
(`requireUser`, `requireRole`, `requirePermission`) decide whether the user
reaches the router at all; `AccessControl.authorize(user, resource, action,
ownerId?)` decides whether they may touch a specific row.

Sessions are rows in the `sessions` table, named by the `jti` claim in the
cookie's JWT. The signature proves the token is ours; the row decides whether
it is still live, which is what makes `auth.revokeSession(id)`,
`auth.revokeAllSessions(userId, { except })` and a real "sign out everywhere"
possible at all. `auth.listSessions(userId)` backs a "where am I signed in"
screen. A signature on its own cannot be taken back.

**Anything that revokes must be awaited** — `destroySession()` writes to the
database now, and a dropped promise leaves a "signed out" user whose token
still works.

Properties the auth service holds, worth not undoing. All are covered by
`tests/auth.test.ts`, so a change that breaks one will say so:

- **Roles come from the database on every request.** The session token carries
  a `role` claim and nothing reads it, so a stale or tampered claim grants
  nothing.
- **Nothing leaves the service carrying a credential.** `toSafeUser()` is the
  only exit; it strips `passwordHash`, `pin` and `totpSecret`.
- **Every failed factor costs an attempt**, the second factor included, and the
  lockout refuses the correct password too.
- **A wrong password and an unknown account are indistinguishable** — same
  message, and the same time spent, since a missing user is still verified
  against a dummy hash. Returning early there turns the form into a way to
  test whether an address has an account.
- **Signing out revokes the session**, changing a password ends every *other*
  session, and a reset ends all of them.
- **A passkey signs in only its own account.** Sign-in looks the passkey up
  by its id *and* the account's id. By id alone, any passkey on the site
  would sign its holder in as whichever email they typed.
- **Validation errors are sentences.** Import `zValidator` from
  `@server/lib/validator`, not the package, or a refused request reaches the
  page as "[object Object]".
- **Sign-in and sign-up return to `?next=`**, so a page that needs an account
  can send someone to `/login?next=…` and get them back. The value passes
  through `safeNextPath` (`worker/lib/next-path.ts`), which keeps it only if it
  stays on this origin. Never redirect to a raw query value: `//evil.example`
  and `/<tab>/evil.example` both leave the site in a browser.
- **Emails are stored and compared lowercased**, via `normaliseEmail`. SQLite
  compares text case-sensitively, so skipping it lets one mailbox become two
  accounts and locks people out of their own.
- **Password hashes carry their cost** (`pbkdf2-sha256$rounds$salt$hash`) and
  are re-hashed on sign-in when it is raised, so `PASSWORD_HASH_ITERATIONS` can
  go up without a reset for anybody — **but never above 100,000.** Workers'
  WebCrypto refuses PBKDF2 past that ("iteration counts above 100000 are not
  supported"), so every sign-up and sign-in fails. Node does not enforce it, so
  the tests pass regardless; `tests/crypto.test.ts` pins the limit, and config
  clamps higher values.
- **The password policy is enforced in one place** (`assertPasswordPolicy`) and
  the register form is told the same numbers, so the form cannot advertise a
  rule the server does not apply.
- **Emailed links are hashed, single-use and pointed at `ORIGIN`.** Reset and
  confirmation tokens live in `verification_codes`; a new one retires the
  old, at most one a minute per account, and `/forgot-password` answers the
  same for every address. A reset ends every session and any lockout, and
  still asks for the second factor. Email itself is
  `worker/services/email.service.ts` (Cloudflare Email Service); see
  `references/backend.md`.
- **`REQUIRE_EMAIL_VERIFICATION` lives in the guards.** An unconfirmed user is
  sent to `/verify-email`, which no guard covers. Never put that page, or
  `/verify-email/resend`, behind `requireUser`: the user could never leave.

Feedback: `htmxToast(c, msg)` when the response itself renders,
`flashToast(c, msg)` when you are about to `c.redirect(...)` — it survives the
navigation. Available in `c.var`: `db`, `auth`, `app` (branding/locale),
`authConfig`.

More in `references/backend.md` and the repo's `endpoints.md`.

## MCP tools

`/mcp` is a remote MCP server for agents (the `frug-brain` Cloudflare Agent,
Claude, any MCP client), in `worker/mcp/`. Clients register themselves,
send the user to `/authorize`, and get an OAuth token bound to
`MCP_SERVER_URL`. `/authorize` only shows consent to a session signed in with
two factors: a passkey with user verification, or a password plus a TOTP
code (`TWO_FACTOR_METHODS` in `auth.service.ts`, from `sessions.auth_method`).
Each request re-reads the user, roles and permissions from D1, so revoking a
role or deactivating an account applies to agents at once.

A tool is data in `worker/mcp/tools/` (`defineTool`), and the scopes the
OAuth server offers are derived from the tools. **When you build a Drizzle
feature agents should reach, add its tools in this order:**

1. **Service first.** Put the queries in `worker/services/<feature>.service.ts`
   and call them from both the route and the tool, so both answer from the
   same owner-scoped `where` (`notes.service.ts` is the pattern). Never
   query in the tool itself.
2. **Schemas from Drizzle.** `inputSchema` and `outputSchema` come from the
   feature's drizzle-zod schemas: `insert<X>Schema.pick({...})` for writes,
   `select<X>Schema` for results, `.shape.<field>` for single fields. The
   `outputSchema` root must be an object: wrap lists as `{ items: [...] }`.
   No transforms in an input schema: they have no JSON Schema form.
3. **Scope and permission.** `scope: "<feature>:read"` for reads,
   `"<feature>:write"` for anything that changes data (asked for as a
   step-up, answered `403 insufficient_scope` until approved).
   `permission: "<feature>.<action>"` from `PERMISSIONS_AVAILABLE`: a user
   without it never sees the tool.
4. **Authorize per row.** Call `AccessControl.authorize()` in `run`, with the
   owner id for a row you loaded, exactly as the route does.
   `run(args, { db, props, app })`: `props` is the caller, `app` the site's
   settings as pages get them in `c.var.app`. Use `app.timezone` for "today"
   (`today(app.timezone)`), never UTC.
5. **Register it** in `TOOLS` in `worker/mcp/tools/index.ts`. Mutations are
   logged to `auth_logs` (`mcp_mutation`) by the registry; do not log
   arguments yourself, they are user content.
6. **Test it** in `tests/mcp.test.ts`: listed only with the permission, a
   write refused without its scope, and a real call through the token.

`wrangler dev` rewrites the request host to the production route, so the
URL no longer matches `MCP_SERVER_URL` and `/mcp` answers 404 there. Preview
MCP with `npx wrangler dev --local-upstream localhost:8787` (and
`MCP_SERVER_URL`, `ORIGIN` on that port in `.dev.vars`), or use
`npm run dev`.

Connecting a client (Claude, the MCP Inspector, an `agents` SDK Agent) and
disconnecting one: `docs/mcp-clients.md`. Grants show on the profile page
under "Connected apps"; "sign out everywhere" and a password reset revoke
them all (`revokeAllGrants` in `worker/mcp/oauth.ts`).

## Search and sharing

Server rendering already does the hard part, and the rest is built in.
`worker/lib/seo.ts` gives every page a canonical from `ORIGIN`, Open Graph and
Twitter tags, JSON-LD via `jsonLd`, and `noindex` on sign-in, admin and
query-string URLs. `worker/routes/seo.ts` serves an environment-aware
`robots.txt` and the sitemap. On top of that:

- `canonical-url.middleware.ts` 301s HTTP → HTTPS and trailing slashes away;
- `NotFound.tsx` is a real 404 page;
- `APP_OG_IMAGE` plus `scripts/og-image.mjs` give every page a share image;
- `public/_headers` with the `CF_VERSION_METADATA` binding caches CSS for a
  year;
- `ISLANDS` in `main.ts` keeps auth JavaScript off public pages.

What a route owes: a real `title` and `description`, one `<h1>` with no
skipped heading levels, and a sitemap entry if it's public. The full guide,
including how to audit a site, is `references/seo.md`.

Traps that pass every test, each the reason a built-in piece looks the way it
does:

- **Cloudflare answers `http://` with a 200** unless "Always Use HTTPS" is on,
  so every page exists twice.
- **`wrangler dev` rewrites the host to production over plain HTTP.** The
  redirect reads `CF-Visitor`, not `c.req.url`; trusting the URL loops a local
  preview.
- **A Vite `define` never reaches production:** `wrangler deploy` bundles
  `worker/index.ts` itself. Per-deploy values come from the runtime.
- **`?v=` on `client.js` runs the bundle twice**, because the lazy chunks
  import it by its bare URL. Only `main.css` is versioned.
- **A UI-only parameter (`?topic=`) gets `noindex` plus a canonical** by
  default. That's a conflicting signal; pass `noindex: false` there.
- **Structured data must match the visible page.** No rating, review or FAQ
  that isn't on it.

## Conventions worth keeping

- **Money is integer cents.** Convert at the edges with `dollarsToCents` and
  `formatCents`; never do float arithmetic on money.
- **Soft delete** — set `deletedAt`, filter with `isNull(...)`, so history
  survives. Always `.returning()` and report an empty result rather than a
  silent success (see "Traps" above).
- **Calendar dates are `YYYY-MM-DD` strings**, handled by `worker/lib/dates.ts`
  (`today`, `addDays`, `daysUntil`, `isOverdue`, `relativeDueLabel`). They work
  in UTC on purpose: a due date is a day, not an instant, and doing the
  arithmetic on a local-time `Date` moves it by one either side of midnight.
  The exception is *which day it is now*: use `today(c.var.app.timezone)`
  (`APP_TIMEZONE`) for anything a person reads as "today", or a Perth user
  sees yesterday's list until 8am.
- **Never return a raw `users` row.** `Auth.toSafeUser()` strips
  `passwordHash`, `pin` and `totpSecret`. Every exit from the auth service
  goes through it.
- **Locale and currency come from `c.var.app`**, not hardcoded — the
  formatters in `worker/views/lib/utils.ts` take them as arguments.
- Match the surrounding code's comment density and naming. Explain _why_ in
  comments, not _what_.

## Verifying

```bash
npm run build     # wrangler types → tsc → client + server bundles
npm run test      # route smoke tests, signed out and signed in
npm run lint
npm run format:write
```

A fresh checkout needs `scripts/agent-setup.sh` (`npm install` and
`wrangler types`) first. Some harnesses run it at session start
(`docs/agents.md`); otherwise run it once yourself.

To see it running: `npm run migrate:local` once, then `npm run dev` on
:3000 (`.dev.vars` needs `JWT_SECRET`; set `RP_ID=localhost` and
`ORIGIN=http://localhost:3000` there for passkeys).

**Then actually look at it.** The tests assert that HTML comes back; they never
assert it is legible. Before calling UI work done, with `npm run dev` running:

```bash
npm run shots -- /orders /orders/new     # --auth for pages behind sign-in
```

It screenshots each path in light and dark, at desktop and 390px, into
`design/shots/` with a contact sheet, and prints any console error or
redirect. Read the PNGs; that is the check. For a one-off script of your own,
Playwright is installed and Chromium is already on disk. Do not run
`playwright install`:

```ts
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
// A sandboxed session proxies HTTPS through its own CA:
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
```

Two cautions from experience. Give a boosted navigation time to finish before
asserting on the next page — otherwise you will diagnose your own race as an
app bug. And a stale `client.js` is served from cache without a content hash in
its filename, so a hard reload is part of reproducing anything.

## Shipping

Cloudflare's Git integration builds and deploys on every push — there is no
deploy command anyone runs. Push, then watch **Settings → Builds**.

Schema changes deploy themselves: `npm run deploy` (the dashboard's Deploy
command) applies migrations immediately before the new code goes live. D1
migrations are forward-only, so a destructive change needs a forward fix
rather than a rollback. `docs/deploy.md` covers setup, failures and rollback.

## Template versions

`frugal.json` records the template release a repo is built from.

- **In the template repo,** every change is a release: bump its `version`
  (semver) and add a `## [<version>] - <date>` section to `CHANGELOG.md`
  saying what a site owner gets and must do by hand. CI fails without both,
  and merging to `main` tags `v<version>`. Schema changes still get a
  migration here; sites generate their own on upgrade.
- **In a site,** never hand-edit it. `npm run template` lists releases not yet
  applied; `npm run template -- upgrade` merges them in, then run
  `npm run gen` if the schema changed, and resolve any conflict markers.
- **A site with no `frugal.json`** predates versioning. Do not guess its
  version silently: follow "Sites made before versioning" in
  `docs/template-versions.md`, confirm the release with the user, then `pin`.

## Cookies and consent

Every cookie and local-storage item the site sets is listed once, with its
category, in `worker/config/cookies.config.ts`. The banner, the preferences
dialog and the `/cookies` page are built from that list.

- **Strictly necessary** (sign-in, flash messages, the access gate, the
  consent cookie itself) need no consent and are always on.
- **Functional, performance, targeting** are off until the visitor allows
  them. `COOKIE_CATEGORIES` in `wrangler.jsonc` says which of the three the
  site offers; list only what it really uses. Empty means no banner at all.
- **Adding a cookie:** add it to `COOKIES` under its category. Then set it only
  with consent: `allows(c, "performance")` on the server
  (`worker/lib/consent.ts`), `window.cookieConsent.allows("performance")` in
  the browser. A `cookie-consent` event fires on `window` when the visitor
  chooses again, so a script can start (or stop) then.
- **Remembered theme is functional.** The theme toggle saves the choice only
  while functional cookies are allowed, and withdrawing them clears it.

**First-party analytics are built in, as the performance category.** Once a
visitor allows performance cookies, `worker/components/analytics.ts` reports
each page (path, source, device, browser, load time, time in view) and each
form sent (where from, where to; never its contents) to `/api/analytics`,
which re-checks consent and stores rows in `analytics_event` (D1, nothing
leaves the site). Visitors get `_fa_vid` (a year) and `_fa_sid` (30 minutes);
a signed-in visitor's rows carry their user id. `/admin/analytics` shows the
totals, pages, slow pages, sources, devices, the way to each form and each
signed-in visitor's journey. Rows older than `ANALYTICS_RETENTION_DAYS`
(default 395) are pruned. Withdrawing consent deletes the two cookies. Bots
and `/admin` pages are not counted. Linking views to accounts is personal
data: say so in the site's privacy notice.

Never load analytics or an advertising tag before `allows` says yes, and never
add a non-necessary cookie without listing it: the list is what the visitor
is shown, so an unlisted cookie is one they were not told about.

## Access gate

`ACCESS_GATE` locks a site to invited visitors: `"off"`, `"session"` (one
browser per link, single-use) or `"link"` (the link works anywhere until it
expires). Links are managed at `/admin/access`. A route a locked-out visitor
must reach goes in `OPEN_PATHS` / `OPEN_PREFIXES` in
`worker/middleware/access-gate.middleware.ts`; everything else is gated
automatically. `ACCESS_GATE_PATHS` narrows it to some sections
(`"/reports,/beta"`), leaving the rest public; an opened link lands on the
first. A gated route can read `c.var.accessLink` to see whose invitation let
the visitor in. Turning it on for a site with a privacy notice means adding the
`site_access` cookie to that notice.

## Reference files

- `references/new-site.md` — **read this first if the repo is still the
  template.** The ordered procedure from fresh copy to working app.
- `references/bindings.md` — D1, KV and R2: which to use for what, how to wire,
  remove or add each, and how to verify before deploying.
- `references/design.md` — the design loop: brand, references, directions,
  screenshots, the checklist, and the commands behind them.
- `references/patterns.md` — recipes for each kind of page and section, and
  the tag vocabulary references share.
- `references/discovery.md` — finding components in external libraries with
  `npm run find`, choosing between candidates, adapting them into tokens,
  rebuilding their interactions, and crediting them.
- `examples/README.md` (repo root, not this skill) — five example sites and
  the section components they share, by tag; `/examples` under `npm run dev`.
- `references/styling.md` — the theme system in depth: every token and its
  role, adding a theme, component patterns, dark-mode pitfalls.
- `references/backend.md` — schema, validation, services, auth, RBAC, HTMX
  response patterns, testing.
- `references/frontend.md` — server views vs client islands, HTMX attributes,
  when a Lit component is justified and how to write one.
- `references/seo.md` — search and sharing: what's built in and how to extend
  it (redirects, 404 page, share image, structured data, caching, lazy
  islands), the per-page checklist, titles and descriptions, silent traps, how
  to audit a site, and the owner actions code can't do.
