# Changelog

All notable changes to this template are documented here.
This project follows Semantic Versioning.

Every change to the template is a release: bump `version` in `frugal.json`
and add a section here headed `## [<version>] - <date>`. CI refuses a pull
request that does neither, and merging to `main` tags the release `v<version>`.
Sites built from the template read these sections when they upgrade, so write
each one for a site owner: what changed, and anything they must do by hand.
See `docs/template-versions.md`.

## [9.1.0] - 2027-01-02

Public pages with query strings are now eligible for indexing by default.
Set `noindex: true` on search or filter routes you want excluded. The default
canonical URL drops query parameters, so set an explicit canonical URL for
each separately indexed pagination page. Crawlers can now read the sign-in
pages' noindex directive, and invalid last-modified dates are omitted from the sitemap.

Features can import Db and Actor from @server/types and ownerRelation from
@server/schema/common. See [feature boundaries and retirement](docs/feature-contract.md).
The boundary tests check feature imports, routes and services. Review custom
imports against that guide. The legacy session validators now use the deployed
session columns and ISO timestamps. No SQL migration, backfill or config change.
Invitation management is now scoped to the issuing admin. Direct traffic reports require an admin context. For sites that removed Notes but kept other examples, use this release’s updater.

## [9.0.0] - 2027-01-02

From 8.2.0, use the [Frugal 9 migration guide](https://github.com/JaredStanbrook/frug-template/blob/v9.0.0/docs/upgrade-9.md)
before upgrading. The Worker now runs one shared router. Custom sites must
move route registrations and views into worker/site. Installed kits must
support 9.x. Notes persistence and permission checks now live in the service. Custom
Notes callers must pass the authenticated actor. Sites that removed Notes
but kept other examples need the guide's merge preparation. No template
database, backfill, dependency or binding changes.

## [8.2.1] - 2027-01-02

Notes now keeps database access and action checks in its feature service.
No schema changes, backfills, configuration or URL changes. Custom callers of listNotes and createNote must
pass the authenticated actor with id, roles and permissions instead of an ID.
Use getNoteForEdit, updateNote and deleteNote instead of importing ownedBy.

## [8.2.0] - 2027-01-02

Rehearse a tagged upgrade from a local template checkout with
`npm run template -- upgrade 8.2.0 --from ../frug-template` once this version
of the script is installed. Review reported core differences. The test suite
now runs the Worker against disposable Wrangler D1. No production settings,
migrations or backfills are required.

## [8.1.1] - 2027-01-01

The database inspector now defaults off, escapes HTML and masks credential fields
in both formats. Admins can enable it locally by setting `ENVIRONMENT=development`
and `DEV_INSPECTOR=true` in .dev.vars only. No migration or production change.

## [8.1.0] - 2027-01-01

MCP tools can now require a role during consent, discovery and calls.
For a role-protected route, set `requiredRole` on its tool as described in
[the MCP guide](.agents/skills/frugal/references/mcp.md). Existing tools
keep their access rules. No new variables, migrations or backfills.
Sites upgrading from before version 8 should use the [v8 bootstrap](docs/upgrade-8.md).

## [8.0.0] - 2027-01-01

Use the [v8 upgrade guide](docs/upgrade-8.md) **before running upgrade**.
Older scripts can lose edits on moves. Core moved into worker/core, site
registration into worker/site and the removable Notes example into
worker/features/notes. Port custom imports and registrations and check kit
compatibility. No new bindings, schema changes or backfills are required.

## [7.1.7] - 2027-01-01

- Access link and Notes dates now follow `APP_TIMEZONE`. Pass the site timezone
  as the third argument to `formatDateShort` in custom timestamp views.
- Page guards, the invitation gate, rate limiting and cookie preferences now
  use the same htmx request check. Custom clients expecting htmx responses
  should send `HX-Request: true`.
- During upgrades to or within 7.x, follow the [site review checklist](docs/upgrade-7.md#review-equivalent-code-in-the-site-repository)
  to find and test equivalent htmx and Zod fixes in custom features and kits.
- Raised the minimum Zod version to 4.6.7 and shared validation rules across
  Notes and role operations. Custom passkey clients must omit
  `clientExtensionResults` or send an object.
- Recovery forms now handle invalid email and mismatched passwords with HTTP 422.
  Verification supports sign-out without JavaScript. Notes replaces the whole
  card when editing and coordinates save and cancel requests.
- No migration or configuration changes. Custom recovery clients should render
  the validation response on 422.

## [7.1.3] - 2026-12-31

- Expanded the [Frug 7 upgrade notice](docs/upgrade-7.md) with published
  release and pin checks, the browser and machine write boundaries, Notes
  grant cleanup, and htmx 4 migration examples and verification commands.

## [7.1.2] - 2026-12-31

- Added the [Frug 7 upgrade notice](docs/upgrade-7.md). Sites moving to 7.x
  should apply the browser-write and ownership fixes separately from the htmx
  migration and verify their own routes and kits.

## [7.1.1] - 2026-12-31

- Worker instructions now link to the htmx 4 contract and Notes example.
  The guidance and debugging skills read the official documents in the
  installed htmx package. Run `npm ci` after updating the lockfile.

## [7.1.0] - 2026-12-31

- Notes now demonstrates htmx 4 live search and inline editing, with a native
  search form and full edit page for JavaScript-disabled browsers. The same
  editor renders submitted values and field errors. Back and Forward restore
  the filter URL. No database migration or new settings are required.

## [7.0.3] - 2026-12-31

- Browser writes now require same-origin request metadata across the app,
  including JSON APIs, admin forms, account pages, consent and analytics.
  Update scripted browser-route clients to send the exact app Origin.
  Bearer-authenticated OAuth and MCP retain their existing protocol handling.
- User-initiated session revocation now includes the account in the mutation.
- The Notes UI, list, and MCP tools already worked only with the current
  account’s notes. No template workflow used cross-owner editing or deleting.
  The old administrator and `notes.update.any` / `notes.delete.any` route
  exceptions are gone. Remove those Notes grants from site role configuration
  or existing role grants if configured. No database migration is required.

## [7.0.2] - 2026-12-31

- htmx forms that opt into an HTML error swap, such as a 409 conflict or 422
  validation response, now render that response without a generic error toast.
  Generic errors keep the current view and still show a toast. If you copied
  the browser error handler, move the decision to `htmx:before:swap`, after
  htmx has resolved the status rule. No migration or new settings are required.

## [7.0.1] - 2026-12-31

- Notes now checks same-origin form writes and limits edit, update and delete
  to the note owner, including for administrators. If you copied the Notes
  router, bring over its CSRF middleware and owner-scoped queries. No database
  migration or new settings are required.

## [7.0.0] - 2026-12-31

- Upgrade to htmx 4.0.2. For site-specific views and kits, run
  `npx htmx.org@4.0.2 upgrade-check --ext .tsx -- worker kits`. Review inherited
  attributes, event names and Fetch event details. Compare custom fragment
  routes against `HX-Target` values such as `div#results` and distinguish
  `HX-Request-Type: partial` from full-page boost and history requests. Widen
  a kit’s `frug` range only after verifying it against this release.
- Back and Forward fetch full pages from the server. HTTP errors keep the
  existing DOM unless a view opts into a status swap. No database migration,
  backfill, or new environment variables are required.

## [6.1.0] - 2026-12-31

- Upgrade to 6.1.0 or later before stripping. Keep example markers intact
  while merging and move site-specific code outside them.
- After design approval, run `npm run strip-examples -- --dry-run` and review
  any local work in demo files before running `npm run strip-examples`.
  Sites with a root DESIGN.md must pass `npm run strip-examples -- --check`.
  As-is and starter-kit setups keep the examples.
- The demo now uses NOTES_USER_PERMISSIONS in wrangler.jsonc. Move any custom
  Notes grants there for the user role if keeping the demo. No backfill or
  migration is required by default. Keep the note
  table unless the owner explicitly approves deletion. Only then use
  `--drop-notes`, run `npm run gen` and verify that only note is dropped.

## [6.0.0] - 2026-12-30

- Run npm ci after upgrading. Lint now includes Markdown checks for agent
  docs. Repair stale references and keep custom instructions within the
  budgets in tests/agent-docs.test.ts.
- The read-only checkout check compares origin with the template URL in
  frugal.json. Identify upstream contribution forks explicitly.
- Frugal now loads for setup, upgrades and major features. Follow the root and
  Worker instructions for smaller edits. Update custom pointers to the new
  registration and UI references.
- Site-wide design approval covers home and a system sheet. Capture a
  representative screenshot per page with `npm run shots -- --inventory --a11y`.
- Port the shared shell and system pages before features. Record per-page
  screenshot evidence and identify which captures received visual review.
- **Required on upgrade.** Match `scripts/lib/shot-pages.ts` to your mounted
  host pages before running tests. Classify host non-page GETs in `tests/shot-pages.test.ts`.
  Each kit must declare `pages` in `kit.json` and list any `nonPageGets` (see
  `docs/kits.md`). The inventory reads installed manifests automatically.
  With the access gate off, the expected response for `/admin/access` is 404.
  The runner fills gaps in navbar and footer coverage across roles, themes and widths.
  Add local screenshot accounts and fixture IDs as described in
  `.agents/skills/frugal/references/design.md` before visual review.
  Check installed kits support 6.x before upgrading. Kits capped below 6
  need a compatible release. No migration or production config changes.

## [5.0.2] - 2026-12-30

- Updated the npm lockfile to resolve all 15 audit findings, including the
  critical cross-spawn advisory. Scoped overrides keep the existing Drizzle
  Kit and Hono dev server on patched esbuild and minimatch versions.
- Site owners need no manual configuration or migration steps.

## [5.0.1] - 2026-12-30

- Added a frugal skill workflow for agents upgrading existing sites. It covers
  release and commit review, preserving site customizations, verification,
  and identifying improvements to contribute back to the template.
  Site owners have no manual steps for this documentation update.

## [5.0.0] - 2026-12-30

- Updated Hono to 5, SimpleWebAuthn to 14, Lucide to 1, Vite to 8, Vitest
  to 5, and ESLint's global definitions to 17.
- Build and test tooling now targets Node.js 26.15.1 with Node 26 type
  definitions. TypeScript 7 runs `npm run typecheck`, with TypeScript 6
  installed for the ESLint parser.
- **Site upgrade:** Use the Node version in `.node-version` locally and in
  CI. Update any explicit `NODE_VERSION` build override to match. No database
  migration or backfill is required.
- Update installed kits to versions that declare template 5 support before
  starting the upgraded site. If you maintain a kit, run its tests against
  Hono 5 and Vitest 5 before widening its `frug` range.
- If your site or an installed kit calls Hono's signed-cookie helpers,
  reissue cookies as users return. Hono 5 treats v4 signed cookies as missing.
  The template's JWT session cookie does not use those helpers.

## [4.10.3] - 2026-12-30

- Disabled page-level rubber-band scrolling and clipped horizontal overflow.
  Site owners have no manual upgrade steps.

## [4.10.2] - 2026-12-30

- Updated ESLint to 10.17.0 and updated its JavaScript and TypeScript presets.
  Site owners on the template’s pinned Node.js version have no manual upgrade steps.

## [4.10.1] - 2026-12-28

- Shortened agent instructions and moved detailed guidance into task-specific references.
- Reduced routine build and test output while keeping warnings and failure details.
  Site owners have no manual upgrade steps.

## [4.10.0] - 2026-12-22

- Installed kits can add account-specific form sections to the shared profile page.

## [4.9.1] - 2026-12-22

- The account profile mobile editor has a country calling-code picker and
  saves the number in international format.

## [4.9.0] - 2026-12-22

- The menu and footer group administrator links in a separate column. Kits
  can mark their own administration links for this group.

## [4.8.0] - 2026-12-22

- Kits using template accounts share the standard header and footer and can
  add links to them based on the signed-in user's access.

## [4.7.1] - 2026-12-22

- Installing a kit removes the shipped Notes example pages and tools. The
  Notes database schema is retained so existing rows are preserved.
- Access-link administration is hidden and returns 404 when the access gate
  is disabled.

## [4.7.0] - 2026-12-22

- Kits can use the template account pages and handle their own data cleanup
  before a shared account is deleted.

## [4.6.0] - 2026-12-22

- A standalone kit can supply the site's homepage and public account routes. Template
  administrators can still sign in at `/login?account=admin`. See `docs/kits.md`.
- Invalid template session cookies are discarded without logging the token.

## [4.5.0] - 2026-12-21

### Added

- Kits can run scheduled tasks on the same Cloudflare Worker as the site.
  Existing sites need no changes. For a kit that requires a schedule, add
  its Cron Trigger to `wrangler.jsonc` and redeploy. See `docs/kits.md`.

## [4.4.4] - 2026-12-15

### Fixed

Two ways `npm run template -- upgrade` (`scripts/template.ts`) failed on a
site several releases behind. Both turned up upgrading a real site from
0.4.0.

- **One edited file blocked the whole upgrade.** When the template removed a
  file the site had edited, the removal no longer matched and `git apply`
  refused the entire patch, so nothing was applied. 3.3.0, which turned
  `.claude/skills/frugal/` into a link to `.agents/skills/frugal/`, hit every
  site that had touched the frugal skill. Such a file is now removed with the
  rest, and listed with `git diff <old release> HEAD -- <file>`, which shows
  the site's edits so they can be moved to where the template keeps the file
  now.
- **A site upgrading across 3.4.0 did not build.** Upgrades leave `kits/` to
  the site, so `kits/index.ts`, which the template's code imports, never
  arrived. When a site has none, the upgrade now adds the template's empty
  registry. An existing one is left alone.

### What to do by hand

- An upgrade runs the site's own copy of the script. To upgrade from a
  release before this one with the fix, take this release's script first:
  `git show frugal/v4.4.4:scripts/template.ts > scripts/template.ts` (after
  `npm run template`, which fetches the tags), commit it, then run
  `npm run template -- upgrade`.

## [4.4.3] - 2026-12-14

### Security

- **A password could end up in the URL.** The sign-in and sign-up forms
  (`worker/views/pages/Login.tsx`, `Register.tsx`) are sent by their
  islands, which load after the page. A form sent before its island arrived
  (a slow connection, a quick Enter) went by GET, so the email and password
  landed in the address bar, the browser history and the server's request
  log. Now:
  - every one of those forms says `method="post"`;
  - `worker/components/main.ts` holds a submit from any island that has not
    loaded yet, loads it, and sends the form again through the island once
    it is there, so nothing typed is lost;
  - `POST /login` and `POST /register` (a form sent before any script ran)
    answer with a redirect back to the form, `?next=` kept, and read nothing
    from the body.

### What to do by hand

- Nothing, unless your site has its own form inside a lazily loaded island
  without a `method`: give it `method="post"`.
- Request logs from before this release may hold passwords in `/login?…` or
  `/register?…` lines. Check your Workers logs and delete any you find; ask
  the people affected to change their password.

## [4.4.2] - 2026-12-12

### Fixed

- **Smaller gap above the footer.** The footer's top margin drops from
  `mt-20` to `mt-10` (`worker/views/components/Footer.ts`): pages already
  pad their own bottom, so the two stacked into a large empty band.
- **`#modal-container` and `<app-toaster>` moved below the footer**
  (`worker/views/Layout.tsx`). Between `<main>` and the footer they were
  flex items in the page column; a site that gives that column a `gap`
  got one extra gap above the footer for each. Nothing to do by hand; a site
  that customised its Layout may need to move the two lines itself.

## [4.4.1] - 2026-12-11

### Fixed

- **No light flash before dark mode.** A small script in the page head
  (`worker/lib/theme.ts`) now puts `light` or `dark` on `<html>` before the
  stylesheet loads, so the first paint is already in the visitor's theme.
  The theme used to come from the client bundle and the footer switch, both
  of which ran after the page had painted.
- **No flicker on page changes.** `<theme-provider>` and the footer switch
  share the visit's choice through `window.__theme` instead of re-reading
  storage, which is empty without cookie consent, so a boosted navigation no
  longer flips a chosen theme back for a moment.

### What to do by hand

- Nothing, unless your site reads or sets the `light`/`dark` class itself:
  read and update `window.__theme` too, or call `setTheme()` from
  `worker/components/ui/ThemeProvider.ts`.

## [4.4.0] - 2026-12-11

### Added

- **Install a starter kit from your phone.** Upload the kit's `.zip` to your
  repo on github.com (Add file → Upload files) and the new **Install starter
  kit** action (`.github/workflows/kit.yml`) runs `npm run kit add`, deletes
  the zip and pushes; Cloudflare deploys it. A failed install pushes nothing.
  Walkthrough in `docs/deploy.md` → "Add a starter kit".
- Agents have a short setup path for a site run as it comes, or with a starter
  kit and nothing else: no brief, no design work (the `frugal` skill,
  `references/new-site.md`).

### Changed

- `npm run kit add` names where a kit's settings go on the live site
  (`vars` in `wrangler.jsonc`, or a Secret in the Cloudflare dashboard), not
  only `.dev.vars` and `wrangler secret put`.

### What to do by hand

- Nothing. The action needs GitHub Actions enabled on your repo (the default)
  and may push to it as `github-actions[bot]`; delete the workflow if you do
  not want that.

## [4.3.0] - 2026-12-11

### Changed

- **The template ships unstyled.** So the `design` workflow starts from a
  site's own product rather than the template's look, the remaining house
  style is gone: greys instead of the "Ink and cobalt" theme (the status
  colours stay), the system font instead of Archivo, a plain border instead
  of the ruler under the header and over the footer, the site name as text
  instead of the F mark, a grey placeholder favicon, and plain-weight page
  titles. `design/brand.md` no longer describes a brand. Every component works
  as before.

### Removed

- `public/fonts/` (Archivo) and its preload, `BrandMark`
  (`worker/views/components/BrandMark.ts`), and the `ruler`, `draw-y`,
  `draw-x`, `draw-icon`, `type-in`, `wipe-in`, `caret` and `settle`
  utilities. `reveal`, `stagger`, `enter` and `accordion` remain.

### What to do by hand

- **If your site kept the template's look** (you never ran `/design`), the
  upgrade turns it grey. To keep it, restore `worker/index.css`,
  `public/fonts/`, `BrandMark.ts` and `public/favicon.svg` from v4.2.0, or
  run `/design` for your own.
- **If you import `BrandMark` or use one of the removed utilities**, the build
  fails or the class does nothing: copy them back from v4.2.0.
- `design/brand.md` is not applied by upgrades; yours is unchanged.

## [4.2.0] - 2026-12-11

### Added

- Recovery checks every confirmed way into the account. A reset link to an
  account with a confirmed mobile now also needs a code texted to it.
- "Use my mobile instead" on the forgot-password page (when texts can be
  sent): a texted code to a confirmed mobile, then the reset link by email, or
  straight to the new password when the site can't send email.
- The owner is told by email and text when their password is reset.

### Changed

- People resetting the password on an account with a confirmed mobile need
  that phone as well as the email. Nothing to do unless you have your own
  reset page: it must send `code` with the new password (`docs/sign-in.md`).

## [4.1.0] - 2026-12-11

### Added

- "Confirm it's you" before changing how an account signs in: adding or
  removing a passkey, security key, password or authenticator app, text-code
  changes, a new mobile number and deleting the account need a sign-in from the
  last five minutes, or the dialog that asks again. Accounts with a password,
  passkey or authenticator can't use a texted or emailed code for it. See
  `docs/sign-in.md`.
- `requireRecentAuth` middleware for your own sensitive JSON routes, and
  `withReauth()` for the client calls that hit them.

### Upgrading

- Run `npm run gen` for the migration (`sessions.reauth_at`).
- If you call these endpoints from your own pages, wrap the call in
  `withReauth()`, or handle the new 403 `{ requireReauth, methods }`.

## [4.0.0] - 2026-12-11

Sign-in methods and additional security are now two settings, shown apart on
the profile. See `docs/sign-in.md`.

### Breaking

- **Usernames no longer sign in.** Password and PIN sign-in take the email
  address only. Tell any users who signed in with a username.
- **The authenticator app moved to `AUTH_SECOND_FACTORS`.** A site that keeps
  `totp` in `AUTH_METHODS` and never sets `AUTH_SECOND_FACTORS` behaves as
  before. Signing in with an authenticator code alone, with no password, is
  gone.
- **The second step is held on the server.** A sign-in that needs it answers
  `403 { requireSecondFactor, factors, requireTotp }` and sets an httpOnly
  `mfa_pending` cookie; `POST /api/auth/2fa/verify` finishes it. Sending the
  password again with `totpCode` still works. The `<totp-verify-modal>`
  island is removed; custom sign-in pages must use the new step.
- **Codes last five minutes**, not ten (texted and emailed).
- `worker/services/phone-code.service.ts` is now `otp.service.ts`.

### Added

- `email` sign-in method: a six-digit code emailed to the account.
- `AUTH_SECOND_FACTORS` (`totp,sms,security_key`): text-message codes and
  FIDO2 security keys as extra security, beside the authenticator app.
- Trusted devices (`TRUSTED_DEVICE_DAYS`, default 30, `0` off), listed and
  forgotten on the profile; a password change or reset forgets them all.
- An email to the owner when an account signs in from a new device.
- New defaults in `wrangler.jsonc`: `AUTH_METHODS "password,passkey,email"`.

### Upgrading

1. Run `npm run gen` for the migration (`user_devices`, `credentials.kind`,
   `users.sms_2fa_enabled`), then deploy as usual.
2. Add `AUTH_SECOND_FACTORS` and `TRUSTED_DEVICE_DAYS` to your
   `wrangler.jsonc` vars, or leave them out to keep the old behaviour.
3. `email` sign-in needs email sending (`EMAIL` binding and `EMAIL_FROM`).

## [3.9.0] - 2026-12-11

### Added

- Texts through Twilio for auth (`docs/texting.md`). Nothing changes until
  you set `TWILIO_ACCOUNT_SID`, `TWILIO_FROM` and the `TWILIO_AUTH_TOKEN`
  secret. Then:
  - the profile shows the mobile number and confirms it with a texted code;
  - `sms` in `AUTH_METHODS` adds a Text tab to sign-in: a six-digit code to a
    confirmed mobile, with the authenticator code too where one is set up;
  - a guest's link (`GUESTS_ENABLED`) texts a code, and only the code signs
    them in; a sign-up with a guest's number texts them their link.
- `sendText()` for your own texts, and `textGuestLink()` for guests.
- Locally, with Twilio unset, texts are printed to the terminal.

### Changed

- The `sms` method used to need `SMS_PROVIDER_API_KEY` and did nothing. That
  var is gone; Twilio replaces it.
- Changing the mobile number on the profile now unconfirms it.

### Upgrading

- Run `npm run gen`: a migration adds `verification_codes.attempts`.
- Add `"TWILIO_ACCOUNT_SID": ""`, `"TWILIO_FROM": ""` and
  `"SMS_COUNTRY_CODE": ""` to `vars` in `wrangler.jsonc` if the merge did not.
- Remove `SMS_PROVIDER_API_KEY` from `.dev.vars` and your secrets if you set it.

## [3.8.0] - 2026-12-11

### Added

- Guest accounts, off by default. Set `GUESTS_ENABLED` to `"true"` and your
  own form (a booking, a checkout) can call `auth.createGuest()` to sign
  someone in with only a name and a mobile number. They come back through a
  private link you send them (`guestLink()`, served at `/m/<token>`), and turn
  the guest into a full account at `/register`, keeping everything they did.
  See `docs/guests.md`. With the var off (the default) nothing changes, and
  `/m/` answers 404.
- Upgrading: add `"GUESTS_ENABLED": "false"` to `vars` in your
  `wrangler.jsonc` if the merge did not, then `npm run gen`. No migration.

### Changed

- A sign-up with a mobile number that a guest already has is refused, but
  only while guests are on.
- Request logs and analytics drop the token from any `/m/<token>` path.

## [3.7.0] - 2026-12-10

### Added

- Any account with an email can add the sign-in method it lacks, from the
  profile page. A password account can add passkeys (one per device; the
  browser skips passkeys it already holds). A passkey-only account can set a
  first password. New endpoints: `POST /api/auth/passkey/add/options`,
  `POST /api/auth/passkey/add/verify` and `POST /api/auth/set-password`, all
  for signed-in accounts only. Setting a password never replaces an existing
  one; changing it still needs the current one. The profile only offers the
  methods enabled in `AUTH_METHODS`. Nothing to do by hand.

## [3.6.0] - 2026-12-10

### Added

- MCP tools receive the site's settings: `run(args, { db, props, app })`,
  where `app` is what pages get in `c.var.app` (time zone, locale, currency,
  origin). A tool can now say what "today" is in the site's time zone.
  Existing tools keep working unchanged. Nothing to do by hand.

## [3.5.5] - 2026-12-10

### Fixed

- On starter kit pages, a checkbox or radio button now sits beside its label
  text, and the whole label is a 44px target. Before, each landed on its own
  line away from its text. Nothing to do by hand.

## [3.5.4] - 2026-12-10

### Documentation

- `docs/kits.md` spells out the starter kit naming rules and the versioning
  policy: the kit contract changes only in a template major release. Nothing
  to do by hand.

## [3.5.3] - 2026-12-10

### Fixed

- On a phone, a wide table on a starter kit page scrolls sideways inside
  itself instead of widening the whole page. Nothing to do by hand.

## [3.5.2] - 2026-12-10

### Fixed

- `npm run kit add` and `remove` no longer fail on a site that has never run
  a build. They generate the worker types (`npx wrangler types`) before the
  compile check when `worker-configuration.d.ts` is missing. Nothing to do by
  hand.

## [3.5.1] - 2026-12-10

### Fixed

- Starter kit pages now get their default look. The element styles for
  `<main data-kit>` lost to the template's own base styles, so kit headings
  rendered small and buttons looked like plain text. Each rule now carries
  the `[data-kit]` attribute's weight. Nothing to do by hand; a site that
  restyled kit pages with Tailwind classes is unaffected.

## [3.5.0] - 2026-12-10

### Starter kits: the installer

`npm run kit` installs and removes starter kits from their zip files, with no
file to edit by hand. See the README's "Installing a starter kit" and
`docs/kits.md`.

- `npm run kit add <zip> [--dry-run]`, `remove <name> [--drop-data]`, `list`,
  `doctor`, `sync`. No new dependency: zips are read with `node:zlib`.
- `add` refuses on any clash before changing a file, and undoes every change
  if a later step fails. `remove` keeps the kit's data unless `--drop-data`
  (and the kit's name typed to confirm).
- `kits.lock.json` records what is installed. Commit it with the kit.
- `drizzle.config.ts` also reads `kits/_retired/*/schema/*.ts`, where a
  removed kit's schema keeps its tables.
- The template's own tests (`tests/kits.test.ts`, `tests/mcp.test.ts`) now
  ignore installed kits, so a site's kits never fail them.
- CI gains a `kit-install` job that packs the example kit and installs,
  builds, tests and removes it on every change.

Nothing to do by hand.

## [3.4.0] - 2026-12-10

### Starter kits: extension points

Sites can now take installable starter kits (a CRM, bookings, …) that live in
`kits/<name>/` and never edit a template file. With no kit installed, nothing
changes: same routes, same schema, same tools. The installer (`npm run kit`)
follows in a later release.

- **`kits/index.ts`** lists installed kits. It is generated: leave it to the
  installer. `worker/kits.ts` wires each kit in and refuses to start on a bad
  one, with a message saying what to fix.
- **What a kit gets:** routes under `/<name>` (behind the access gate; its
  `public` paths are opened), nav items, MCP tools on `/mcp`, permissions and
  role grants merged into your RBAC config, and its tables in `/dev`.
- **Schema:** `drizzle.config.ts` now also reads `kits/*/schema/*.ts`, so
  `npm run gen` writes your migration for a kit's tables.
- **Bare kit pages are styled** inside `<main data-kit>` by new rules at the
  end of `worker/index.css`, using your theme tokens.
- `kit.json` contract and validator: `worker/lib/kits.ts`. Decisions:
  `docs/DECISIONS.md`.
- `npm run template -- upgrade` now leaves `kits/` alone.
- `tsconfig.json` includes `kits/**/*`.

Nothing to do by hand. If you changed `drizzle.config.ts`, `NavBar.tsx`'s
`getMenuItems`, or the `Resource` type in `access.service.ts`, expect a merge
conflict there on upgrade.

## [3.3.1] - 2026-12-10

### Docs: kit contract notes

New `docs/kit-contract-notes.md`: how routing, views, migrations, MCP tools,
config and tests work today, and the extension points proposed for installable
starter kits. Nothing in the running site changes; no action needed.

## [3.3.0] - 2026-12-09

### Works with any coding agent

The agent instructions and skills no longer assume Claude Code. Nothing in
the running site changes: no route, schema, dependency or `wrangler.jsonc`
setting moved.

- **`AGENTS.md` is the one set of instructions** for every harness
  (OpenCode, Claude Code, Codex, Copilot, Gemini CLI, …). `CLAUDE.md` is now a
  short adapter that imports it with `@AGENTS.md`.
- **Scoped rules are nested `AGENTS.md` files.** `.claude/rules/backend.md`
  is now `worker/AGENTS.md`, `.claude/rules/frontend.md` is now
  `worker/views/AGENTS.md`, and the Lit and GSAP rules have a new
  `worker/components/AGENTS.md`.
- **Skills live in `.agents/skills/`**: `frugal`, `design-sandbox`, `design`
  (was the `/design` command in `.claude/commands/design.md`) and the new
  `design-review` (the old `design-reviewer` agent's procedure).
  `.claude/skills/` holds symlinks to them, because Claude Code reads only
  that folder. The `design-reviewer` agent remains and runs the skill.
- **The session setup script** moved from `.claude/hooks/session-start.sh`
  to `scripts/agent-setup.sh`, which any harness or person can run.
  `.claude/settings.json` still runs it at the start of Claude Code cloud
  sessions.
- **OpenCode adapter:** `opencode.json` (the HyperUI MCP server) and
  `.opencode/commands/design.md` (`/design`). No model, provider or key is
  set in the repo; choose those in your own harness config.
- New `docs/agents.md`: how each harness loads the instructions and skills,
  and how to use OpenCode with OpenRouter or any other provider.
- README and docs say "your coding agent" where they said Claude, and
  `docs/mcp-clients.md` adds OpenCode.
- The frugal skill's description is now quoted, so strict YAML parsers accept
  it.

### Upgrading

The upgrade applies moves as a delete plus an add.

- **If you edited `CLAUDE.md`, `.claude/rules/` or `.claude/skills/frugal/`,**
  those files will conflict. Move your own rules into `AGENTS.md` (or the
  nested `AGENTS.md` for that folder) and your skill edits into
  `.agents/skills/`, then keep the template's `CLAUDE.md` adapter.
- **On Windows,** enable symlinks (`git config core.symlinks true`, with
  Developer Mode on) or Claude Code will not find the skills. Other harnesses
  read `.agents/skills/` directly.
- A custom skill of your own: put it in `.agents/skills/<name>/` and, for
  Claude Code, add `ln -s ../../.agents/skills/<name> .claude/skills/<name>`.

## [3.2.1] - 2026-12-09

### Which document is which

The docs now agree on how a site's documents relate:

- **The brief** (`design/brief.md`, from `docs/brief-prompt.md` or
  `docs/brief-template.md`) is the only document the owner writes.
- **`PRODUCT.md`** is the design side of the brief (users, screens and their
  states, the feel; no schema). Claude writes it from the brief at setup, and
  `/design` Stage 1 reads only it. `/design` writes it from the brief if it is
  missing.
- **`DESIGN.md`** is the look `/design` Stage 1 produced and the owner
  approved.
- **`design/brand.md`** is regenerated from the code after the design is
  ported, for small changes later.

Updated: `README.md` (a table of the four, the setup steps, an Agents row,
the layout), `docs/brief-*.md`, `design/README.md`, `CLAUDE.md`, `/design`,
and the frugal skill's `new-site.md`, `design.md` and `SKILL.md`. New-site
setup now runs `/design` for the look instead of `npm run brand` first.

Nothing to do by hand. A site with a brief but no `PRODUCT.md` gets one the
next time `/design` runs.

## [3.2.0] - 2026-12-09

### Connected apps, and revoking them

- **Profile → Connected apps** lists each MCP client holding a grant on the
  account (its name, scopes and when it was connected), with a Disconnect
  button that revokes the grant and its tokens at once
  (`POST /profile/apps/:grantId/revoke`, logged as `mcp_revoke`).
- **"Sign out everywhere" and a password reset now revoke every MCP grant**
  too, so an agent's token does not outlive the sessions they end.
  `Auth.resetPassword()` now returns the user's id.
- **CORS:** `/mcp`, `/oauth/*` and `/.well-known/oauth-*` skip the site's
  same-origin CORS policy and answer CORS themselves, so a browser client on
  another origin (the MCP Inspector) can connect. They take a bearer token,
  never a cookie, so this opens nothing a cookie could be used for.
- **`docs/mcp-clients.md`**: connecting Claude, Claude Code, the MCP
  Inspector and an `agents` SDK Agent (`addMcpServer`), and disconnecting.
- The consent page's "Change" badge now has readable contrast in light mode.

### Design tooling

- `npm run shots` takes `--size` as a list (`desktop`, `wide` at 1440px,
  `phone`) and `--out <folder>`. `/design` Stage 1 screenshots the sandbox
  with it into `design/sandbox/`, and Stage 2 compares at the same widths.
- Sandbox pages set `.dark` from the system setting, as the app does, so a
  dark screenshot is dark.
- `/design` writes `PRODUCT.md` before forking Stage 1; the forked skill
  stops with "PRODUCT.md missing" instead of trying to ask.
- `frontend.md` documents calling `scan(this)` from a Lit island's
  `firstUpdated()` so GSAP animations inside it start.
- Tidied: `_sandbox/**` left the UI rule paths, and `tsconfig.json` lost
  two excludes that matched nothing it includes.

Nothing to do by hand. If your site removed `worker/mcp/`, also drop the
`listConnectedApps` call in `worker/app.tsx` and the `revokeAllGrants` calls
in `worker/routes/api/auth.ts` and `worker/routes/web/auth.tsx`.

## [3.1.0] - 2026-12-09

### A remote MCP server for agents

`/mcp` lets an agent (a Cloudflare Agent such as `frug-brain`, Claude, any
MCP client) read and change the site's data as a signed-in user, through
OAuth 2.1. It lives in `worker/mcp/`.

- **Sign-in with two factors.** A client sends the user to `/authorize`,
  which shows a consent page only to a session signed in with a passkey
  (with user verification) or with a password plus an authenticator code.
  Anyone else is asked to sign in again that way. The page names the app,
  where it sends the user back to, and each scope as Read or Change;
  Change scopes start unticked. It cannot be framed.
- **Tokens follow the user's live permissions.** Every MCP request re-reads
  the user, roles and permissions from D1. A tool the user has no
  permission for is not listed. A write tool without its approved `:write`
  scope is answered `403 insufficient_scope`, so the client asks again.
  Deactivating an account ends its agents' access at once.
- **Starter tools:** `whoami`, `list_notes` and `create_note`, with schemas
  derived from the notes Drizzle schemas. Every write is logged to
  `auth_logs` as `mcp_mutation`; each approval as `mcp_authorize`.
- **Endpoints:** `/mcp`, `/.well-known/oauth-protected-resource/mcp`,
  `/.well-known/oauth-authorization-server`, `/oauth/register` (dynamic
  client registration), `/oauth/token`, `/authorize`.
- **Notes queries** moved into `worker/services/notes.service.ts`, shared by
  the notes routes and the MCP tools.
- **Sessions record how they were signed in** (`sessions.auth_method`).

### What to do by hand

- Run `npm install` (new: `agents`, `@modelcontextprotocol/server` pinned to
  the 2.4.0 that `agents` expects,
  `@cloudflare/workers-oauth-provider`).
- Run `npm run gen` for the `sessions.auth_method` migration. Existing
  sessions count as one factor, so people sign in again before connecting
  an agent. Nothing else changes for them.
- In `wrangler.jsonc`, add `"compatibility_flags": ["nodejs_compat",
"global_fetch_strictly_public"]`, an `OAUTH_KV` binding (the same
  namespace id as `KV` is fine), and the var
  `"MCP_SERVER_URL": "https://<your domain>/mcp"`. Add
  `MCP_SERVER_URL="http://localhost:3000/mcp"` to `.dev.vars`.
- To preview MCP under `wrangler dev`, pass `--local-upstream`; see the
  frugal skill, "MCP tools".

## [3.0.0] - 2026-12-09

### A blank starter and a two-stage `/design`

The starter no longer ships a designed landing page, so a new site's design
starts from its own product instead of the template's look.

- **Home page.** `worker/views/pages/Home.tsx` is now a plain name and
  tagline (`APP_NAME`, `APP_TAGLINE`).
- **`/design` has two stages.** Stage 1 (the new forked `design-sandbox`
  skill) designs from `PRODUCT.md` alone in a static `_sandbox/`, screenshots
  it into `design/sandbox/`, and writes `DESIGN.md`, then stops for your
  approval. Stage 2 ports it into Hono JSX, HTMX, Lit islands and GSAP. Under
  `npm run dev` the sandbox is served at `/_sandbox/`; both builds,
  `tsconfig.json`, ESLint and Tailwind's scan leave it out, and
  `.gitignore` covers `_sandbox/` and `design/sandbox/`.
- **GSAP lifecycle manager.** `registerAnimation(selector, init)` in
  `worker/components/lib/animations.ts` runs each animation in a
  `gsap.context()` scoped to its element, reverts it when HTMX swaps the
  element out (`hx-preserve` elements keep theirs), starts new matches after
  each swap, and does nothing under reduced motion. GSAP (`gsap`, a new
  dependency) loads as a lazy chunk only on pages with a match.
- **Rules.** The root `CLAUDE.md` sets the precedence between `PRODUCT.md`,
  `DESIGN.md`, WCAG 2.2 AA, the `gsap-*` skills and polish rules, and lists
  folders not to read. `.claude/rules/backend.md` and `frontend.md` load only
  for server or UI files.
- **Tailwind config.** Removed `components.json`, a leftover shadcn/ui
  config pointing at a `src/index.css` that does not exist. Tailwind v4 is
  configured only through `@tailwindcss/vite` and `worker/index.css`.

### What to do by hand

- **`button()`** moved from `worker/views/components/sections/button.ts` to
  `worker/views/components/button.ts`. Update any import of it.
- **If you kept the template's landing page**, the upgrade replaces it with
  the plain one: restore yours from git, or build a new one with `/design`.
- Run `npm install` for `gsap`.
- Optional, to use every Stage 1 step: install the Impeccable skill and CLI
  (`npx impeccable install`), and the `gsap-*` and
  `make-interfaces-feel-better` skills if you use them.

## [2.4.0] - 2026-12-07

### Motion

The home page now moves, with a small motion system any page can use. Each
effect shows order, confirms an action or answers the pointer; things enter
once and settle, and nothing loops.

- **The hero** rises in as the page loads: the label, the headline a word
  at a time (whole on a phone), the paragraph, then the buttons. The primary
  button's arrow nudges forward on hover.
- **The four steps** play as each one scrolls into view. The timeline draws
  down to the step's number, the title, text and command rise in turn, and
  the picture prints itself: the file listings line by line, the
  `wrangler.jsonc` diff written in, and the build log typing its commands
  before "Live at" lands with a brief cobalt wash and an idle `$` prompt
  whose caret blinks four times.
- **Commands type themselves** on wider screens, and **Copy** now swaps to a
  green check and "Copied" for a moment. Both labels hold their space, so
  nothing moves.
- **What's already in it:** the items arrive in turn and each icon draws
  itself, stroke by stroke.
- **Questions** slide open and closed (where the browser can animate to
  `auto`; elsewhere they open at once, as before), and an open answer now
  stays open when you click elsewhere on the page.
- **Everywhere:** in-page links glide and land clear of the header, buttons
  ease their colours and sink a pixel when pressed, the phone menu fades out
  as well as in, Back to top's chevron lifts on hover, and boosted links
  between pages cross-fade (220ms, the View Transitions API). Form and
  fragment swaps still change at once.

How it is built: tokens and utilities in `worker/index.css` ("Motion"),
`MOTION_SCRIPT` in every page's head (`worker/lib/motion.ts`), and one
IntersectionObserver in `worker/components/lib/motion.ts`. No new
dependency; it adds about 1.3 KB of gzipped CSS and well under 1 KB of
script.

- **Reduced motion gets the page settled**: nothing hidden, nothing moving,
  and the copy, menu and answer still change state. So does a browser with
  no script, and so does `npm run shots`.
- **Nothing waits on an animation.** Content is hidden only under
  `html[data-motion]`, which the head script sets before the first paint,
  and takes off again if the client script has not started within three
  seconds. Every line of code is in the page from the start, readable and
  selectable.
- Only opacity, translate, scale and clip-path move, so there is no layout
  shift.

New pieces you can use: the `reveal`, `stagger`, `draw-x`, `draw-y`,
`draw-icon`, `type-in`, `wipe-in`, `caret`, `settle`, `enter` and
`accordion` utilities with `data-reveal`; the `ease-enter` easing;
`<Icon pathLength={1}>`; and `CodeWindow`'s `caret` prop. The styling
reference's new "Motion" section has the rules and a worked example.

### Removed

- The unused `.scroll-text` marquee (`@keyframes infinite-marquee`) in
  `worker/index.css`: an endless loop that ignored reduced motion.

### Docs

- The frugal skill's styling reference has a "Motion" section and a pitfall
  about keyframe names (tw-animate-css already defines `enter` and
  `caret-blink`; a second rule of the same name silently replaces the
  first). The design checklist gains a motion line, and the frontend
  reference says where the scripts live.

### By hand

- **If you replaced `worker/views/pages/Home.tsx`,** the upgrade may leave
  conflict markers in it. Keep yours.
- **If you changed the head of `worker/views/Layout.tsx`,** keep the new
  `MOTION_SCRIPT` line where you resolve any conflict. Without it the page
  still works, settled, with no motion.
- **If you used `.scroll-text`,** copy it back from the 2.3.0 `index.css`
  into your own CSS.

## [2.3.0] - 2026-12-07

### A new footer

The footer moves out of `Layout.tsx` into
`worker/views/components/Footer.ts`, adapted from HyperUI's company-info and
slim footers and credited on its first lines.

- **The brand and tagline sit beside columns of links.** Pages lists the
  nav's own links for the visitor's roles, from `menuConfig`, so the two
  never disagree; it is left out when the nav has none. Account offers
  Profile and Log out, or Sign in and Create account. Columns size to their
  content and wrap on a phone.
- **A slim bar underneath** holds the copyright, the cookie link (it still
  reopens the cookie choice when the site offers optional cookies), the
  theme switch and Back to top.
- **Back to top moves focus as well as the page.** `<body>` now carries
  `id="top"`, so the next Tab lands on the header.
- Every link and button is a 44px target, and focus shows as the cobalt
  outline with 4px corners. The theme switch's buttons take 4px corners
  too, in place of circles.
- `getMenuItems` is now exported from `NavBar.tsx`, for the footer.
- The tagline line is left out when `APP_TAGLINE` is empty, where the old
  footer repeated the app's name.

### Docs

- The frugal skill's footer recipe, styling and SEO references point at
  `Footer.ts` and say where to add a column.

### By hand

- **If you changed the footer in `Layout.tsx`,** the upgrade may leave
  conflict markers there. Take the new `Footer({ ... })` call, then move your
  links into a column in `Footer.ts`.

## [2.2.0] - 2026-12-06

### A new top bar

`worker/views/components/NavBar.tsx` is rebuilt from component libraries,
crediting each on its first lines: daisyUI's navbar for the bar, HyperUI's
header for the links and the phone menu, and daisyUI's dropdown and menu for
the account menu.

- **Both menus are native popovers.** They open from a button with no
  script, close on Escape or a click outside, and keep `aria-expanded` in
  step. The phone menu drops down under the bar instead of covering the
  screen. Where a browser cannot anchor a popover to its button yet
  (Firefox, for now), daisyUI opens the account menu in the middle of the
  screen.
- **The current page** is marked with `aria-current="page"`, a quiet fill
  and bold text.
- **The account button** shows your initials in a hairline box rather than
  a cobalt circle, and Log out is ink rather than red, so cobalt stays for
  the page's one action. The phone menu offers Sign in and Create account
  without a second cobalt button, and leaves out the one for the page you
  are on.
- **The phone toggle** turns into a close button while its menu is open.
- **Icons are inline SVG**, so the bar draws complete before the client
  script runs.
- `menuConfig` is unchanged: links per role, as before.

### Docs

- The styling reference notes that the `d-` prefix renames daisyUI's own
  component variables too: `--d-menu-active-bg`, not `--menu-active-bg`.

### By hand

- **If you changed `NavBar.tsx` beyond `menuConfig`,** the upgrade may leave
  conflict markers in it. Take the new file and copy your `menuConfig`
  entries back in.

## [2.1.0] - 2026-12-06

### The template's own brand, kept out of sites

`design/brand.md` is now committed in the template: the voice, rules,
density and theme of the template's own site, which `/design` reads.

- `npm run template -- upgrade` no longer applies `design/brand.md`. It is
  the site's own, like `CHANGELOG.md`.
- `npm run brand` stops if the file's heading names another app than
  `APP_NAME` (a site made from the template starts with `# Frug brand`), and
  says to delete it, or to fix the heading after a rename.
- The frugal skill's new-site and design steps say to delete the template's
  brand file before writing the site's own.

### By hand

- **This one upgrade brings `design/brand.md` across**, because it runs your
  copy of the upgrade script, from before the change. If you have your own
  brand file, keep your version where they conflict. If you had none,
  delete the one it added (`# Frug brand`). Later upgrades leave it alone.

## [2.0.0] - 2026-12-06

Major only because sections were removed from
`worker/views/components/sections/`: if a page of yours imports one, the
upgrade deletes it and the build fails. Nothing else needs changing on a site.

### The template's home page, rebuilt from component libraries

The home page (`worker/views/pages/Home.tsx`) was rebuilt with the design
loop, and with its sections taken from component libraries through
`npm run find` rather than from `examples/`. It now walks through the four
steps from a copy of the template to a live site, each beside what it
produces, then lists what is already built and answers the usual questions.

The new sections in `worker/views/components/sections/`, each crediting its
source on its first line:

- `Walkthrough`: numbered steps on a line, from daisyUI's timeline.
- `CodeWindow` and `FileWindow` (`Mockups.tsx`): a terminal, diff or file
  drawn as a window, from daisyUI's mockup-code and mockup-window and
  HyperUI's code block with a file name.
- `PartsList`: a heading beside a two-column list with icons, from HyperUI's
  feature grid.
- `CopyCommand`, rebuilt from HyperUI's terminal command block: a `$`
  prompt, a copy icon, and a live region that tells screen readers the
  command was copied. Same props as before.
- `Faq`, rebuilt from HyperUI's divided FAQ with chevrons. Same props.

The home page's icons are rendered on the server with `Icon` and lucide,
rather than by the client script, so they show before it runs.

`button(variant, "square")` now has the brand's 4px corners (`rounded-lg`,
which is `--radius-field`); it had 2px.

### Removed

`HeroStack`, `StatRow`, `FeatureList`, `LayerStack`, `CtaBand`, `AppWindow`
and `Terminal` are gone from `worker/views/components/sections/`; the new
home page does not use them.

### By hand

- **If one of your pages imports a removed section,** copy it back from
  `examples/` and change its imports to the files beside it:
  `examples/components/sections/hero/HeroStack.tsx`,
  `stats/StatRow.tsx`, `features/FeatureList.tsx`, `features/LayerStack.tsx`,
  `cta/CtaBand.tsx`, and `examples/components/ui/AppWindow.tsx` and
  `Terminal.tsx`. To check first:
  `grep -rnE "sections/(HeroStack|StatRow|FeatureList|LayerStack|CtaBand|AppWindow|Terminal)" worker/`
- **If you replaced the home page,** the upgrade leaves conflict markers in
  `worker/views/pages/Home.tsx`. Keep your version.

### Docs

- The frugal skill's "Styling" section describes the daisyUI variables as
  they are since 1.0.0 (it still described the old mapping layer), with
  separate rows for hairlines and form-field edges.

### Fixes

- `prettier --check` (CI's `npm run format`) no longer fails after
  `npm run brand`: `design/brand.md` is in `.prettierignore`, since the
  script rewrites its tables on every run.

## [1.0.2] - 2026-12-06

### Fixes

- **`npm run dev` serves on port 3000**, as the docs, `.dev.vars.example`,
  `ORIGIN` and `npm run shots` all assume. It was running on Vite's default,
  5173, so passkeys and emailed links built on `ORIGIN` pointed at a port
  nothing served. If something else holds port 3000, the dev server now stops
  with an error rather than moving to another port.
- **`CopyCommand`** (in `examples/`): a long command scrolls sideways, and a
  keyboard can now reach it to scroll it (`tabindex="0"`, with a focus
  outline). axe flagged it on the kestrel example.

## [1.0.1] - 2026-12-06

### The template is MIT licensed

The repository now has a `LICENSE` file (MIT) and a Licence section in the
README. Before this the template had no licence, which by default reserves
every right to its author and lets no one else reuse it.

**By hand:** keep the `LICENSE` file the upgrade adds. MIT asks for its
notice to stay with any copy of the template's code. Your own code can be
under any terms: add your own licence beside it, or none.

## [1.0.0] - 2026-12-06

### The theme speaks daisyUI

daisyUI 5 is installed as a Tailwind plugin, and its theme variables are now
the theme. `worker/index.css` defines `--color-base-100`, `--color-primary`,
`--radius-field` and the rest of daisyUI's names in `:root` and `.dark`, and
the shadcn-style names (`--background`, `--card`, `--muted-foreground`) are
gone. One set of values feeds the template's classes and daisyUI's
components, with no mapping layer between them.

- **Classes.** The colour classes are daisyUI's:

  | Before                                              | Now                                         |
  | --------------------------------------------------- | ------------------------------------------- |
  | `bg-card`, `bg-popover`                             | `bg-base-100`                               |
  | `bg-background`                                     | `bg-base-200`                               |
  | `bg-muted`, `hover:bg-accent`                       | `bg-base-300`, `hover:bg-base-300`          |
  | `text-foreground`, `text-card-foreground`           | `text-base-content`                         |
  | `text-muted-foreground`                             | `text-base-content/70`                      |
  | `border-border`                                     | `border-base-content/12`, or plain `border` |
  | `border-input`                                      | `border-base-content/50`                    |
  | `ring-ring`                                         | `ring-primary`                              |
  | `bg-destructive`                                    | `bg-error`                                  |
  | `text-primary-foreground` (and every `-foreground`) | `text-primary-content`                      |

  `primary`, `secondary`, `success` and `warning` keep their names.
  `chart-1` … `chart-5` stay as the one set daisyUI has no names for.

- **The look is unchanged.** Light mode is white cards on paper with grey
  fills, and dark mode keeps its lifted cards on the blue-black page.
  Secondary text, field edges and hairlines are now the text colour at 70%,
  50% and 12%, which daisyUI does too: 7.1:1, 3.6:1 and about the same faint line
  as before. The `accent` colour is now signal orange (hover uses `base-300`),
  and `neutral` is ink. The sidebar tokens, unused, are gone.
- **daisyUI components** take a `d-` prefix (`d-btn d-btn-primary`, `d-card`,
  `d-modal`), which keeps the stylesheet the size it was: unprefixed, every
  `input`, `menu` or `table` in the source would build that component whether
  a page used it or not. They read the same variables, so they take the brand
  and follow `.dark`. Fields are 44px tall.
- **`scripts/migrate/daisyui-names.ts`** rewrites the old names in classes and
  `var()` uses. The template ran it on itself.
- **The conventions test** fails on an old colour name, on a daisyUI class
  without its prefix (`btn`, `card-body`, `badge-primary`), on `data-theme` and
  `theme-controller`, and on a daisyUI colour missing from `:root` or `.dark`.
- **`worker/index.css`** tells Tailwind to skip Markdown, `scripts/`, `tests/`
  and `.claude/` when it looks for class names, so words in docs no longer add
  CSS.
- **Docs:** `references/styling.md` is rewritten around daisyUI's names,
  including how to start a palette in daisyUI's theme generator, and
  `references/discovery.md` says a daisyUI example needs only the prefix.

**By hand.** This is a major release because your views and CSS have to change.

1. Run `npm install` for `daisyui`.
2. In `worker/index.css`, take the template's version and put your own
   colours back under the new names: `--background` goes to
   `--color-base-200`, `--card` to `--color-base-100`, `--muted` to
   `--color-base-300`, `--foreground` to `--color-base-content`,
   `--destructive` to `--color-error`, `--radius` to `--radius-field`, and
   each `-foreground` to `-content`. Drop `--muted-foreground`, `--accent`,
   `--input`, `--ring`, `--border` (or `--line`) and the sidebar tokens: the
   text colour at a strength replaces them. Give `--color-accent`,
   `--color-neutral` and `--color-info` a value in both blocks.
3. Run `npx tsx scripts/migrate/daisyui-names.ts` to rewrite the old names in
   `worker/` and `examples/` (pass other folders as arguments), then review
   the diff. `npm run test` lists anything it missed.
4. If your theme imports a design-tool export that defines `--border` (shadcn
   exports do), add `:root { --border: 1px; }` after the import, or daisyUI's
   borders break.
5. Look at every page in both themes (`npm run shots -- --a11y`), and keep any
   daisyUI classes you write prefixed with `d-`.

## [0.14.0] - 2026-12-06

### Find components before building them

The design loop now searches four open component libraries before building a
section or component from scratch, and keeps the template's own sections as
the fallback. See the frugal skill's new `references/discovery.md`.

- **`npm run find -- <tag or words>`** searches HyperUI, daisyUI, Flowbite and
  Preline live and lists the best candidates, a round from each library, then
  the template's own sections for that tag.
  `npm run find -- get <library>:<id> [--variant n]` saves one to
  `design/found/` (git-ignored) with its source, licence, the credit line to use, and the interaction hooks
  and palette colours that need adapting. No dependency: it is Node's `fetch`
  against each library's public pages, and nothing fetched is run.
- **`.mcp.json`** connects HyperUI's MCP server for Claude Code.
- **The design loop** (`references/design.md`, `/design`): step 5 is now
  "find before you build". The skill explains how to choose between
  candidates, map library colours onto theme tokens (dropping their `dark:`
  twins), and rebuild library-scripted interactions with `<details>`,
  `<dialog>`, HTMX or a Lit island.
- **`THIRD-PARTY-NOTICES.md`** holds the four libraries' licences, including
  Preline's Fair Use License. An adapted file credits its source on its first
  line: `// Adapted from HyperUI marketing/pricing #2 (MIT) <url>`.
- **`npm run shots -- --a11y`** runs axe-core's WCAG A and AA checks on every
  page, in both themes and both sizes, and reports each violation on a `!`
  line like a console error. The design-reviewer agent uses it. `axe-core` is
  a new dev dependency.

### Stricter conventions test

`tests/conventions.test.ts` now also covers `examples/`, and:

- fails on **any** palette colour class, even one with a `dark:` twin
  (`bg-white dark:bg-gray-900`), because that pair ignores the brand in both
  modes and is how library examples arrive. A translucent black scrim
  (`bg-black/50`) is still allowed;
- fails on library script hooks (`x-data`, `@click="…"`, `data-accordion`,
  `data-dropdown-toggle`, `hs-*`, `data-hs-*`), since none of those scripts
  ship here. Lit's `@click=${…}` binding passes;
- fails when an `// Adapted from` credit names a library missing from
  `THIRD-PARTY-NOTICES.md`.

The TOTP QR code's white backing is now marked `theme-exempt`.

**By hand:** run `npm install` for `axe-core`. If the stricter test fails on
your own views, move each palette colour to a token (`references/styling.md`),
or mark a line that really must keep its colour with `theme-exempt`. Keep
`THIRD-PARTY-NOTICES.md` if you adapt from any of the libraries.

## [0.13.1] - 2026-12-06

### Notes for Claude Code

- New `CLAUDE.md` at the root. It imports `AGENTS.md` and adds what that file
  leaves out: how to run one test, the order CI runs its checks, the
  request pipeline and build split, the steps that make a new feature
  reachable, and the mistakes the build does not catch.
- `AGENTS.md` pointed at local D1 for testing real query behaviour. It now
  points at `tests/utils/realDb.ts`, the in-memory SQLite helper the tests
  already use.

**By hand:** if your site already has a `CLAUDE.md`, the upgrade stops on a
conflict there. Keep your own notes and add the `@AGENTS.md` line plus any
sections you want from this one.

## [0.13.0] - 2026-12-06

### A new look: Ink and cobalt

The template's own theme is redone again, this time from the example sites:
Millrace's framed, ruled layout, in saturated colour with strong contrast.
Every page changes, through the theme tokens wherever possible.

- **Colours:** near-black ink on white, and one electric cobalt
  (`--primary`, #1D40E7, 7.1:1 with white text) for the action, links, focus
  and the parts of a diagram that matter. Dark mode is the same drawing on
  blue-black, with a brighter cobalt (#5583FE). The pale mint and green are
  gone. Charts get cobalt, signal orange, cyan, magenta and amber. Every text
  pair passes WCAG AA in both modes.
- **Corners:** `--radius` is 0.25rem, so corners are square and just
  softened (`rounded-lg` is 4px).
- **Ornament:** a ruler. The new `ruler` utility draws a rule with tick
  marks, in `--border` and `--input`. It replaces `guilloche-edge` under the
  header and above the footer, and separates the home page's bands. The
  `--engrave` token is removed.
- **Mark:** `worker/views/components/BrandMark.ts` draws the new mark, an F
  cut out of a cobalt square, in the header and footer. `public/favicon.svg`
  is the same drawing. `Guilloche.ts` (`Rosette()`, the old `BrandMark()`) is
  deleted.
- **Footer:** the giant outline wordmark is gone. The footer is the ruler,
  then name, tagline, cookie link and theme switch on one row.
- **Home** is built from section components copied out of `examples/` into
  the new `worker/views/components/sections/`: a hero with a terminal and
  the repository's files, three figures, what you get beside a guarded
  route, the stack as layers, four numbered steps with copy buttons, an FAQ
  and a closing band. It all sits in one framed column that runs down into
  the footer's ruler.
- **No pastel:** hovers (`--accent`) are a neutral grey, so cobalt is kept
  for the action. The avatar is solid cobalt. Soft drop shadows are off the
  auth cards and product windows; they have a crisp `--input` edge instead.
- **Sign-in and sign-up:** the method tabs sit in an outlined track, and the
  chosen one is filled with ink. The nav hides "Sign in" on `/login`, as it
  already hid "Create account" on `/register`.
- **Nav:** the current page is underlined in cobalt. The user menu's items,
  the mobile menu's close button and its Profile and Log out buttons are
  44px targets.
- **Notes:** the empty state's dashed frame is drawn in `--input`, so it
  reads on the page, and its icon is cobalt.
- **404:** the "404" label is mono, and the footer shows "Cookie
  preferences" like every other page (`renderNotFound` now passes the
  cookie settings to `Layout`).
- **`LayerStack`** in `examples/` mixes its steps in oklab. In oklch, a white
  card's hue of 0 swung the tint through pink on its way to the primary.
  The copy in `sections/` draws its bars as outlines instead.

**By hand:**

- If your site has its own theme, keep your side of the conflicts in
  `worker/index.css`, `Layout.tsx`, `NavBar.tsx`, `Home.tsx` and
  `public/favicon.svg`. The ruler adds no height: the header is still 4rem,
  so `<main>`'s `pt-16` is unchanged.
- `Guilloche.ts` is deleted. If your site imports `Rosette` or `BrandMark`
  from it, keep the file from your side of the merge, or switch to your own
  logo (or `BrandMark.ts`).
- If your CSS uses `guilloche-edge`, `text-engrave` or `bg-engrave`, keep
  their definitions from your `index.css`, or move to `ruler`.
- `worker/views/components/sections/` is new and only the template's home
  page uses it. Keep what your pages need and delete the rest.

## [0.12.0] - 2026-12-06

### Example sites to build from

`examples/` has five whole marketing sites, built from one set of section
components, for Claude (and you) to start new sites from. Open `/examples`
under `npm run dev`.

- **Kestrel**, an AI code editor, follows cursor.com's layout.
- **Halyard**, hosting for agents, follows vercel.com's.
- **Millrace**, coding agents as a pipeline, follows warp.dev's.
- **Kiln**, an app builder you talk to, follows lovable.dev's pricing page.
- **Basalt**, a backend on a SQL database, follows supabase.com's.

Each has a made-up brand and original copy. The layouts and rhythm come from
the reference; the names, logos, screenshots, colours and words do not.

- **`examples/components/sections/<tag>/`:** 28 section components (header,
  announcement, four heroes, logo row, quotes, a wall of posts, a customer
  story, a security line, seven feature layouts including a bento and tabs,
  pricing tiers, a card gallery, stat row, metric cards, post list, FAQ,
  three CTAs, footer). They are filed under the tags the design references
  use. All are server-rendered and use theme tokens only, so each takes a
  site's brand unchanged. They have 44px targets and use `<details>` and
  radio buttons instead of scripts.
- **`examples/components/ui/`:** button classes, a window frame and terminal
  for product pictures, a copyable command, a chat input, a glow, a tick,
  made-up customer marks, and the scoped theme root.
- **`examples/sites/<site>/`:** each site's page, product pictures (drawn in
  tokens), theme and a README saying what was taken from the reference.
- **Only under the dev server:** `worker/app.tsx` mounts `/examples` when
  `import.meta.env.DEV` is true, so a build leaves the examples out of the
  worker.
- **New page option:** `standalone` renders a page with no template header,
  footer or cookie banner, for a page that brings its own.
- **Docs:** the design loop (`references/design.md`), `patterns.md` and
  `SKILL.md` point at `examples/` for marketing pages. `examples/README.md`
  lists every component, which sites use it, and how to copy one into a site.
- **Tests:** every example renders standalone, and the README must list every
  section component.
- **`npm run ref`:** waits for the page to load, then up to 10s for the
  network to settle. It used to time out on sites that stream video or keep
  polling.

**By hand:** nothing. To drop the examples, delete `examples/`, the
`/examples` route in `worker/app.tsx`, `"examples/**/*"` in `tsconfig.json`,
and their tests in `tests/ui-pages.test.ts`. Tailwind scans `examples/` for
class names, so a few of its classes are in your stylesheet until you do.

## [0.11.0] - 2026-12-06

### A new look: Banknote

The template's own theme is redone. It was designed with the 0.10 design
loop, taking layout ideas from opencode.ai and Hermes Agent. Every page
changes, through the theme tokens wherever possible.

- **Colours:** mint paper (`--background`) and note-green ink (`--primary`),
  with teal, ochre, seal red and plum for charts and note accents. Dark mode
  is the same note at night. Every text pair passes WCAG AA in both modes.
- **Type:** one variable font, Archivo, in place of IBM Plex Sans and
  Michroma. Headings and `font-display` use a condensed heavy cut
  (`font-stretch: 72%`, weight 800). Numbers are tabular everywhere.
- **Ornament:** guilloche, the engraved linework on banknotes. The new
  `worker/views/components/Guilloche.ts` draws `Rosette()` and `BrandMark()`
  from a few short SVG paths. The `guilloche-edge` utility replaces
  `retro-stripes` under the header and above the footer. A new `--engrave`
  token (`text-engrave`) colours it. `public/favicon.svg` is the new mark.
- **Home:** the price, `$0`, sits in the rosette beside one statement and two
  actions. Below are label/content rows for what you get and the four steps
  to start, with copy buttons on the commands.
- **Footer:** name, tagline, cookie link and theme switch on one row, then the
  site name as a giant outline wordmark, cut by the bottom of the page.
- **Profile** uses the same rows: Details, Sign-in, Delete account.
- **Copy:** the nav says "Sign in" and "Create account". Page titles,
  labels and buttons are in sentence case throughout. All-caps labels are
  gone from Profile, note cards and the authenticator setup. The logs page
  has a real `<h1>`.
- **Header:** the bar is now 3.5rem plus its 8px edge (4rem in all), so its
  44px controls have room; `<main>` clears it with `pt-16` and toasts sit at
  `top-16`. Nav links are 44px tall. "Create account" is an outline button,
  so the page's own action is the only filled one, and it is left off
  `/register`.
- **Logs on a phone:** one block per event instead of a six-column table
  that scrolled sideways. Events read "Login failed", not `LOGIN_FAILED`.
- **Fixes:**
  - The sign-in and sign-up cards lost their empty band under the button (a
    zero-height element still took a gap).
  - Every page lines up with the header's left edge; forms keep their
    narrow column.
  - The links under the auth cards and "Forgot password?" are 44px targets.
    The selected sign-in tab has an outline.
  - The cookie lists show a disclosure arrow, and the cookie buttons stack
    on a phone.
  - Cards use `rounded-lg`.
  - The confirm dialog's warning and the authenticator's success state use
    the `warning` and `success` tokens, not raw amber and green.

### Design tools

- `npm run shots -- --auth` signs in only for pages that need it. Each page is
  shot signed out first, then again signed in if it was sent to `/login`. So
  `/login` and `/register` show their forms in the same run.
- `npm run ref` finds the sections of sites that wrap them in
  `display: contents` elements, where it used to see one section.

**By hand:**

- If your site has its own theme, keep your side of the conflicts in
  `worker/index.css`, `Layout.tsx`, `NavBar.tsx`, `Home.tsx`, `Profile.tsx`
  and `public/favicon.svg`. Keep `Layout.tsx`'s `pt-*` on `<main>` and
  `AppToaster.ts`'s `top-*` matched to your own header's height. You can still take `Guilloche.ts`, which nothing
  uses unless you import it.
- The old font files (`michroma-400.woff2`, `plex-sans-*.woff2`) are deleted.
  If your `index.css` still names them, keep them, or switch to
  `archivo-variable.woff2` and its `@font-face` from this release.

## [0.10.1] - 2026-12-05

### Tests that pass on a real site

Found by upgrading a site that deleted the Notes example and imports its
colours from a design export:

- `tests/real-db.test.ts` joined `note` to `users`, so it failed to load on
  any site that had deleted Notes, as the template suggests. It now joins
  `sessions` to `users`, which every site keeps.
- The token test in `tests/design-scripts.test.ts` read `worker/index.css`
  alone, so it failed when the colours live in an imported `tokens.css`. It
  now follows imports and `var()`, as `npm run brand` does.

### `npm run brand` output

- The logo line lists only files named like a logo or icon (`logo`, `icon`,
  `mark`, `brand`, so `favicon.svg` too), not every image in `public/`.
- A variable font's weight range shows as `200–800` rather than `200 800`.

**By hand:** if you already upgraded to 0.10.0 and fixed either test
yourself, keep this release's version of the file. Re-run `npm run brand` to
refresh the generated block.

## [0.10.0] - 2026-12-05

### A design process for Claude

The template now gives Claude a design loop to follow, not just styling
rules. It runs on your own Claude Code and adds no runtime dependencies.

- **`/design <change>`** runs the loop in the frugal skill's new
  `references/design.md`: read the brand, pick the page's recipe, study your
  references, offer directions, build in tokens, screenshot, check against a
  checklist, then get a review.
- **`design-reviewer` agent** (`.claude/agents/`): screenshots the pages you
  name, reads them and returns ranked findings with file and line. It never
  edits.
- **`references/patterns.md`**: recipes for each kind of page (home, list,
  detail, form, settings, empty, dashboard and more) and section (nav,
  pricing, FAQ, footer and more), with one tag vocabulary that references
  share.
- **`npm run shots`**: screenshots every page in `STATIC_ROUTES` (or the paths
  you give) in light and dark, at desktop and phone width, into
  `design/shots/` with a contact sheet, and prints console errors and
  redirects. `--auth` signs in with `SHOTS_EMAIL`/`SHOTS_PASSWORD` from
  `.dev.vars`. The skill's "Verifying" step now uses it.
- **`npm run brand`**: writes `design/brand.md` from `worker/index.css`,
  `wrangler.jsonc` and `public/`, and keeps the sections you write by hand
  (Voice, Rules, Density, Default theme). It follows local `@import`s and
  resolves each `var()`, so a site whose tokens point at a design export
  (`--background: var(--ground)`) gets real colours for light and dark.
  `--from <url>` also reads an old site's colours, fonts and radius into
  OKLCH, to map onto your tokens.
- **`npm run ref -- <url> --tags …`**: captures a site you like into
  `design/references/<name>/` (full page at both widths, one crop per
  section, and `notes.md` for what to take and leave). `--list [tag]` finds
  them again.
- The brief now asks for reference sites (and what to take from each) and
  any existing brand. `new-site.md` sets the look at the start of Step 4.
- `styling.md` has a new "Bringing in a design-tool export" section: import a
  design canvas's tokens unchanged and point the semantic tokens at them. Its
  button and input examples are now `h-11`, the 44px target the rules ask
  for.

### Notes example, after a real design review

The loop's first run was on the Notes page. If you kept Notes (or copied its
shape for your own feature), these fixes apply to your copy too:

- With no notes there is one "New note" button, in the empty state, instead
  of two. The header button, the search and pinned filter, and the
  developer-facing subtitle appear only once a note exists.
- Users without `notes.create` no longer see a "New note" button that leads
  to a 403.
- The list and form pages lost about 96px of doubled top padding (`<main>`
  already clears the header), and line up with the logo (`px-4`).
- Card edit and delete buttons are 44px, with 16px icons. "No details" is
  readable (it failed AA contrast). Card titles are `<h2>`, the date is
  `text-xs`, and the pinned marker has screen-reader text.

**By hand, after upgrading:**

- Make sure `.gitignore` has `design/shots/`.
- The design commands use Playwright, which is not a dependency. In a web
  session Chromium is already on disk. Locally, run
  `npm i -D playwright && npx playwright install chromium`, or set
  `CHROMIUM_PATH`.
- Optional: run `npm run brand` and fill in its hand-written sections, and
  add `SHOTS_EMAIL`/`SHOTS_PASSWORD` to `.dev.vars` for signed-in screenshots.

## [0.9.0] - 2026-12-04

### Appearance switch moves to the footer

- The theme toggle is gone from the header and the phone menu. The footer now
  carries three bare icons, light, dark and system, one press each, with no
  box around them; the chosen one is marked with `aria-pressed`, shown in full
  colour with a dot beneath.
- It lives in `worker/views/components/ThemeSwitch.ts`, rendered by
  `Layout.tsx`. `ThemeToggle` is no longer exported from `NavBar.tsx`.
- A boosted navigation keeps the chosen theme and its pressed button. Before,
  `<theme-provider>` reconnected on the swap and fell back to the stored
  choice, which is "system" for a visitor who has not allowed functional
  cookies.
- **By hand:** if your site renders `ThemeToggle()` from `NavBar.tsx`
  anywhere else, use `ThemeSwitch()` instead. A site that added a theme to
  the toggle's `THEMES` array adds it to `CHOICES` and `THEMES` in
  `ThemeSwitch.ts`.

## [0.8.0] - 2026-12-04

### Email: say why a send failed

- **`sendEmailResult(env, message)`** works like `sendEmail` but resolves
  `{ ok: true }` or `{ ok: false, code }`, where `code` is Email Service's
  reason (`E_RATE_LIMIT_EXCEEDED`, `E_DAILY_LIMIT_EXCEEDED`, ...) or
  `"not-configured"`. Use it when sending many, so the batch can stop at a
  limit. `sendEmail` is unchanged and now calls it.
- `escapeHtml` is exported from `email.service.ts`, for building your own
  HTML part.

### A `<details>` can stay open

- Clicking elsewhere on the page closes every open `<details>`. That suits
  menus but collapses a disclosure that holds content, such as a list of
  people. Add `data-stay-open` to one and it stays as the reader left it.
  Every other `<details>` behaves as before.

### Tests

- `fakeDb`'s update chain answers `.returning()`, so a route test whose
  update ends in `.returning()` no longer fails on the stand-in.

### Skill docs

- The `frugal` skill now covers: inputs in grid rows need `min-w-0`; dense
  forms under the frosted header; a native `<dialog>` for modals and phone
  bottom sheets, reopened after a failed form; anything hidden on a phone must
  be reachable another way; sending an email exactly once; `sendEmailResult`
  for bulk sends.

**By hand:** nothing.

## [0.7.1] - 2026-12-04

### Docs

- **README lists apps built on the same stack.** A new "Apps on the same stack" section links
  to [frugal-brain](https://github.com/JaredStanbrook/frugal-brain), a low-cost AI second brain
  on Workers and D1. Code changes: none.

**By hand:** nothing. If your site rewrote `README.md`, the upgrade may report a conflict
there; keep your own README.

## [0.7.0] - 2026-11-27

### Sign-in returns you where you were

- **`/login` and `/register` take `?next=`.** A page that needs an account
  can send someone to `/login?next=/somewhere` and, once they have signed in
  or registered, they land back on `/somewhere` instead of the home page.
  The links between the two forms carry it along, and someone already
  signed in is sent straight there.
- Only a page on the same site is accepted. Anything else (`//other.site`,
  `/\other.site`, a full URL, or a path with a tab or newline that a
  browser would turn into one of those) goes home instead, so the parameter
  cannot redirect someone to another site after they type their password.
  The check is `safeNextPath` in `worker/lib/next-path.ts`; use it for any
  redirect you build from a query value.

### Fixes

- **`dark:` classes follow the theme toggle.** Tailwind's `dark:` variant
  followed only the operating system, so someone who picked dark on a
  light-mode machine (or the reverse) got the wrong one wherever a view used
  `dark:`. `index.css` now ties it to the `.dark` class the toggle sets.
- **`createRealDb` keeps every column of a join.** It read rows as objects,
  so when two joined tables shared a column name (`id`, `created_at`) only the
  last survived, and the other table's field silently took its value. Tests
  of joined queries were checking the wrong numbers. Rows are now read as
  arrays, as D1 returns them.

**By hand:** nothing. If a test of yours passed only because of the join bug,
it will now fail and show the real values.

## [0.6.1] - 2026-11-27

### Toasts

- **Toasts sent across a client-side redirect now appear.** "Login
  successful!", "Logged out successfully", "Account created successfully!"
  and every other `redirectWithToast` message were written to
  `sessionStorage` under a key nothing read, so they were never shown. They
  now go in the `flash-toast` cookie the server's `flashToast` already uses
  (listed in `cookies.config.ts` as strictly necessary), and the one reader
  shows both.
- Screen readers announce toasts (an `aria-live` region that is always on
  the page).
- A toast stops counting down while the pointer or keyboard focus is on it.
- Errors stay at least 8 seconds, however short a duration they were given.
- At most three at once, newest on top; the same message again restarts the
  one showing instead of stacking a copy.
- They now sit top right, under the nav, instead of bottom right, where they
  covered the cookie banner's buttons. A coloured edge marks the type, they
  use the `popover` theme tokens, and they slide away when closed (no motion
  with reduced motion on).
- Reading the flash cookie no longer throws when another cookie holds a
  stray `%`, and a message containing `;` is no longer cut in two.

**By hand:** nothing. If your own code read `sessionStorage.pending_toast`,
read the toast with `getFlashToast()` instead.

## [0.6.0] - 2026-11-27

### Email, password reset and confirming an address

The site can now send email, through **Cloudflare Email Service**, and uses it
for the two things every sign-in needs.

- **Forgot password.** The "Forgot password?" link on the sign-in page used
  to lead to a 404. `/forgot-password` now emails a link to
  `/reset-password`, where the owner chooses a new password. The link works
  once, for an hour, and only the newest one works. A reset signs the
  account out everywhere, lifts any lockout, and still asks for the
  authenticator code if the account has one. The form gives the same answer
  for every address, so it cannot be used to find out who has an account.
- **Confirm your email.** Every new account is sent a link to
  `/verify-email`. Opening it shows one button to press, so a mail scanner
  that opens links does not confirm an address on its own. The profile shows
  "Confirm your email" until then, and `/verify-email` can send the link
  again (at most once a minute).
- **`REQUIRE_EMAIL_VERIFICATION` now does something.** It was read and
  ignored. Set to `"true"`, a signed-in user with an unconfirmed address is
  sent to `/verify-email` from every page behind `requireUser`,
  `requireRole` or `requirePermission`. A new sign-up goes straight there.
- Reset and confirmation links are built on `ORIGIN`, never the request's
  Host header.
- **Reset codes are no longer written to the logs.** The old
  `requestPasswordReset` printed every live reset code with `console.log`,
  which Workers Logs keeps. Messages are now printed only when `ORIGIN` is
  localhost, which is how you follow a link during local development.
- The unused `sendVerificationCode` and `verifyCode` (six-digit codes,
  stored in the clear, from `Math.random`) are gone, replaced by the links
  above.
- Deleting an account now clears the session cookie. The sign-out it does
  was not awaited, so the cookie survived.

New pieces: `worker/services/email.service.ts` (`sendEmail`, `linkEmail`),
`worker/views/pages/EmailLinks.tsx`, and
`worker/middleware/rate-limit.middleware.ts` (the per-IP auth throttle, moved
out of `routes/api/auth.ts` so the new forms use it too). No schema change:
the links use the existing `verification_codes` table.

**By hand:**

1. Email is off until you set it up. Nothing breaks without it, but
   "Forgot password?" is hidden and new addresses stay unconfirmed. To turn
   it on, follow **Step 7 — Email** in `docs/deploy.md`: onboard your domain
   under Compute → Email Service, then set `EMAIL_FROM` in `wrangler.jsonc`.
   Sending to anyone needs the Workers Paid plan.
2. The upgrade adds a `send_email` binding and an `EMAIL_FROM` var to
   `wrangler.jsonc`. Keep both if you merge that file by hand. Run
   `npm run gen` afterwards so `worker-configuration.d.ts` knows the binding.
3. If `REQUIRE_EMAIL_VERIFICATION` is `"true"` on your site, set up email
   **before** deploying this. It is now enforced, and without email nobody
   can confirm an address, so nobody gets past `/verify-email`.
4. If you added your own `/forgot-password`, `/reset-password` or
   `/verify-email` route, it now clashes with the template's.

## [0.5.1] - 2026-11-25

### Security: passkey sign-in

- **A passkey could sign in to an account that was not its own.** Sign-in
  looked the passkey up by its id alone, so anyone with a passkey on the
  site, on their own account, could ask to sign in as any email address,
  sign with their own passkey, and be let in as that person. The passkey
  must now belong to the account. Every site with `passkey` in
  `AUTH_METHODS` should upgrade now.
- Passkey sign-in also refuses deactivated and locked accounts, as password
  sign-in does, and records the sign-in time.
- It no longer tells a stranger whether an email has an account or a
  passkey: one message for all of them.

### Fixed: signing up

- **Passkey sign-up failed with "[object Object]".** With only one role on
  offer there is no role picker, so the form sent `role: null`, which the
  server refused. A missing role now means the default, on every method.
  Passkey sign-up also opened its session with the wrong argument, and
  opened two; it now opens one, as the others do.
- **Every refused request explains itself in a sentence.** Validation
  errors were sent as an object, and the page printed "[object Object]".
  `worker/lib/validator.ts` wraps `zValidator` to answer
  `{ error: "<sentence>" }`, and the browser's `getErrorMessage` copes with
  an object anyway.
- **The name is asked the same way on every sign-up form.** Passkey asked
  for it (and then threw it away); password and PIN did not ask. Now each
  form has the same optional "Your name", and it is saved. A passkey shows
  it in the phone's or password manager's passkey list.
- Passkey sign-up and sign-in now lowercase the email, like every other
  path, so one mailbox cannot become two accounts.
- A sign-up can set only its own details: `registerUserSchema` lists them,
  rather than accepting every column of `users`.
- Clearer words when a passkey prompt is cancelled, or the device already
  has one.

**By hand:** nothing, unless you copied `zValidator` from
`@hono/zod-validator` into routes of your own: import it from
`@server/lib/validator` to get the same plain errors.

## [0.5.0] - 2026-11-25

### Cookie consent

A banner along the bottom of the page (it covers nothing and blocks nothing)
offers **Cookie preferences**, **Reject all** and **Accept all cookies**.
Preferences opens a dialog with each category — strictly necessary (always
on), functional, performance, targeting — a switch for each, and the cookies
in it. The choice is saved for six months in `cookie_consent`; "Cookie
preferences" at the foot of every page changes it, and `/cookies` lists
everything (and works without JavaScript).

- `worker/config/cookies.config.ts` lists every cookie and its category.
- `worker/lib/consent.ts`: `allows(c, category)` on the server;
  `window.cookieConsent.allows(category)` and a `cookie-consent` event in the
  browser.
- `COOKIE_CATEGORIES` (new var) names the optional categories the site uses.
  Unset: all three. Empty: only necessary cookies, and no banner.
- The theme toggle now remembers the theme only while functional cookies
  are allowed.

### First-party analytics (performance cookies)

With performance cookies allowed, every page view and form send is recorded
in the site's own D1, and `/admin/analytics` (admins, in the nav) reports it:
page views, visitors, visits, signed-in visitors, time on each page, load
speed, slowest pages, where visitors came from, devices, browsers,
countries, the pages seen before each form, and each signed-in visitor's
journey.

- New table `analytics_event` (migration `0004_analytics.sql`); cookies
  `_fa_vid` (a year) and `_fa_sid` (30 minutes), listed under performance.
- Never stored: IP address, full user-agent, query strings, form contents.
  Bots and `/admin` pages are skipped. Consent is checked on the server for
  every beacon; withdrawing it deletes both cookies.
- A signed-in visitor's views carry their user id (dropped, not deleted,
  when the account is deleted).
- `ANALYTICS_RETENTION_DAYS` (optional var, default 395) prunes old rows.

**By hand:**

- Run `npm run gen` to make your own migration for `analytics_event`.
- Add `COOKIE_CATEGORIES` to your `wrangler.jsonc` vars with only the
  categories you use (`""` if you set no optional cookies), list any cookies
  of your own in `cookies.config.ts`, and gate their scripts with `allows`.
- Add Analytics to your admin nav if you replaced `NavBar.tsx`.
- If you have a privacy notice, link it from `/cookies`, and say there that
  signed-in visitors' page views are linked to their account.

## [0.4.0] - 2026-11-25

### Pages open on their content

The template's home page was a hero: a badge, a big heading, a tagline, two
buttons and an illustration, all in front of the content. Sites built from
it copied that shape onto every main page. Now the first thing under the nav
is the content itself.

- The brief asks for **the one thing**: the single most important content on
  the site, what a visitor came for (`docs/brief-prompt.md`,
  `docs/brief-template.md`). The new-site steps ask for it before building
  and open the home page on it.
- The frugal skill gains "Pages open on their content": no hero heading,
  blurb and call-to-action button before the content; a page's title names
  it in a few words; the nav carries the wayfinding.
- `worker/views/pages/Home.tsx` is a one-line title and the feature panel.
  The badge, tagline, sign-in buttons (the nav has them) and orbit
  illustration are gone.

**By hand:** nothing is required. If your home page or other main pages
open on a hero, consider replacing it with the content it points to.

## [0.3.0] - 2026-11-15

### Faster sign-in check

Every signed-in request used to wait on four D1 round trips before the page
did any work: the session, then the user, then roles and permissions. The
user id is in the verified token, so all four now go in one `db.batch`, and
the last-seen/renewal write runs after the response via `waitUntil`. With
D1 a region away, that is three fewer network hops on every signed-in page.

- `RoleService` gains `activeRolesQuery`, `directPermissionsQuery` and
  `resolve`, so a caller can batch the role reads with its own.
  `getRolesAndPermissions` is unchanged.

### Access gate on some paths only

- `ACCESS_GATE_PATHS` (comma separated, e.g. `"/reports,/beta"`) limits the
  gate to those sections; the rest of the site stays public, keeps its nav
  and footer, and stays in robots.txt and the sitemap. Empty means the whole
  site, as before. An opened link now lands on the first guarded path.
- The middleware leaves the link that let a visitor in on
  `c.var.accessLink`, so a route can tell whose invitation it was.

### Documented

- Never batch a join on D1: drizzle reads batch rows by column name, so
  tables that share a name (`id`, `created_at`) come back misaligned with no
  error. Never bind an unbounded id list: D1 refuses more than 100
  parameters. Both in the skill's backend reference and its traps list.
- `tests/utils/fakeDb.ts`'s `batch` returns each query's rows instead of an
  empty list.

Upgrading: add `"ACCESS_GATE_PATHS": ""` to `wrangler.jsonc` if you use the
gate. No migration.

## [0.2.1] - 2026-11-15

### Fixed

- CI's placeholder check failed on every push since the template began
  running as a demo: it demanded the `change-me` D1 and KV ids that the demo's
  own ids had replaced on purpose. It now accepts exactly the demo's ids and
  still fails on any other real one. Because CI never passed, `v0.2.0` was
  never tagged; `v0.2.1` is the first tagged versioned release.
- `npm run template -- upgrade` now lists the template migrations in the
  range. `npm run gen` writes only structure, so a hand-added data step (such
  as the email-lowercasing backfill in `0002`) has to be copied into the site's own
  migration.
- The session-limit test opened sessions in the same millisecond and so
  occasionally evicted the wrong one. Test-only; real sign-ins never collide.

Nothing to do by hand.

## [0.2.0] - 2026-11-15

### Template versions

- `frugal.json` records the template release a repo is built from. A site made
  from the template inherits it, so it knows which version it started on.
- `npm run template` lists the releases a site has not applied, with their
  changelog. `npm run template -- upgrade [version]` replays the template's
  changes between the two releases as a three-way merge, then sets the new
  version. `drizzle/` is skipped (run `npm run gen` for schema changes), as
  are files the site deleted.
- Sites made before versioning have no `frugal.json`. Work out by hand which
  release they match (`npm run template -- guess` helps), then
  `npm run template -- pin <version>`.
- CI (template repo only) requires a version bump and a changelog section on
  every pull request. A merge to `main` tags `v<version>` and publishes a
  GitHub release from that section.

### Access gate

Lock a site to invited visitors while it is not public yet. Ported from a
production site and generalised.

- `ACCESS_GATE` in `wrangler.jsonc`: `"off"` (default), `"session"` or
  `"link"`. `"true"` is read as `"session"`.
  - `"session"`: a link works once. Opening it mints a session token for that
    browser's `site_access` cookie, so a forwarded copy is refused.
  - `"link"`: the link is the credential. It keeps working, in any browser,
    until it expires or is revoked.
- Admins create, copy and revoke links at `/admin/access`. A link's clock
  starts on first open, not on creation. Opening takes a POST from a Continue
  button, so chat link previews cannot spend or start a link.
- Everyone else is sent to `/gone`. Sign-in, `/api`, the bundle, fonts and
  favicon stay reachable; a signed-in admin sees everything. While locked,
  `robots.txt` disallows all, `sitemap.xml` is a 404, and pages a locked-out
  visitor can reach render bare, with no nav, footer, tagline or share image.
- Files in `public/` are not gated unless `run_worker_first` is uncommented in
  `wrangler.jsonc`.
- Schema: new `access_link` table. `timestampColumns` added to
  `worker/schema/common.ts` for rows that belong to the site, not a user.
- Upgrading: run `npm run gen` for the table, and add the `site_access` cookie
  to your privacy notice if you turn the gate on.

## [0.1.0]

The first release: everything before versioning began. Tagged `v0.1.0` at
commit `0896328`.

First release. The template is the platform layer of a production Cloudflare
Workers application, with that application's domain removed, designed so a new
site goes from template to live without a terminal.

### The template

- Hono on Cloudflare Workers: server-rendered JSX, HTMX for partial updates,
  Tailwind v4, Lit Web Components only where client state is unavoidable.
- Multi-method authentication — password, PIN, TOTP, passkey/WebAuthn — with
  failed-attempt lockout, session limits and an `auth_logs` audit trail. Which
  methods a site offers is one variable.
- Role-based access control: roles, role-inherited permissions and per-user
  grants with expiry, all declared in `wrangler.jsonc`. `requireUser`,
  `requireRole` and `requirePermission` guards, plus an `AccessControl` service
  for per-row ownership checks.
- Cloudflare D1 with Drizzle ORM and Zod validators derived from the same table
  definitions, so a schema change propagates to validation and types.
- `worker/config/app.config.ts` — per-site branding, locale and currency are
  configuration, not code edits.
- A `notes` example feature: one complete vertical slice (schema, validation,
  guarded routes, ownership checks, HTMX fragments, soft deletes) to copy the
  shape of and then delete.
- Admin-gated `/dev` database inspector and `/admin/logs` audit view.
- A retro-futurist theme: lunar-grey and deep-navy palettes with an Apollo
  orange primary, self-hosted Michroma and IBM Plex Sans, hard offset shadows,
  a tri-colour stripe band framing the page chrome, an orbit brand mark and a
  home hero built around it. All of it is token-driven in `worker/index.css`.
- `RATE_LIMITER` binding, wired into the auth API as a per-IP throttle ahead of
  any database work. Skipped when the binding is absent, so local dev and tests
  are unaffected.
- Vitest smoke tests covering every route, signed out and signed in.
- Vite build for client and worker bundles, ESLint, Prettier, GitHub Actions CI.

### Deploying without a terminal

The whole dev-to-prod cycle completes from a phone: Claude prepares the repo,
and Cloudflare's Git integration builds, migrates and deploys on every push.
Three dashboard steps are the only manual work. See `docs/deploy.md`.

- `npm run deploy` — `wrangler d1 migrations apply DB --remote && wrangler
deploy`. This is the Deploy command pasted into the dashboard; the default
  `npx wrangler deploy` would ship code against an un-migrated schema.
- `npm run build` runs `wrangler types` first, so the build succeeds in a
  container that starts without the generated, git-ignored
  `worker-configuration.d.ts`.
- `BOOTSTRAP_ADMIN_EMAIL` — registering with this exact address grants `admin`,
  but only while no admin exists, so it disarms itself permanently on first
  use. This is the first-admin path, because `create-admin` needs a CLI.
  Explicit `"role": "admin"` at registration is still rejected.
- `npm run configure` (`scripts/configure.ts`) rewrites every placeholder in
  `wrangler.jsonc` from a few flags, validates the ids, and reports whatever is
  still unset. Intended to be run by Claude from values pasted into chat.
- `docs/deploy.md` is the dashboard-first walkthrough, with a build-failure
  table, a no-CLI manual migration fallback via the D1 console, rollback notes,
  and an appendix on adding a staging environment.
- `wrangler.jsonc` ships production-only with placeholders and inline notes on
  where each value comes from. No staging block: the dashboard flow is one
  Worker, one connected repo, one deploy command.
- `ENVIRONMENT` var, so code can distinguish deployments.

### Self-hosted client assets

- HTMX and Lucide are bundled into `/static/client.js` instead of loaded from
  `cdn.jsdelivr.net` and `unpkg.com`. The page now makes no third-party request
  at runtime: it works offline, needs no `script-src` exception, and no longer
  depends on two external hosts staying up. `lucide@latest` was also unpinned,
  so the icon set could change under a deployed site without a commit.
- Icons are imported individually via `worker/components/lib/icons.ts`, so the
  bundle carries the ~30 in use rather than Lucide's ~1600. Total client
  JavaScript went from 528KB across three requests to 174KB in one — 67% less.
- `tests/icons.test.ts` fails the build for any `data-lucide` literal that is
  not registered, naming the file and the import to add; `renderIcons()` warns
  in the console for names built at runtime. Together these turn a silently
  invisible icon into a caught error.

### SEO

- Per-page metadata via `worker/lib/seo.ts`: a route sets `description`,
  `image`, `type` or `noindex` on `c.render` and inherits the rest. Previously
  every page carried the site tagline as its description, which search engines
  read as duplicate content.
- Canonical URLs built from `ORIGIN` and the path, so a site reachable on both
  a custom domain and `workers.dev` points at one address — and so filters and
  tracking params (`?q=…`, `?utm_source=…`) resolve to the page they vary,
  rather than each combination ranking as its own thin page.
- Open Graph and Twitter card tags, so a shared link renders a preview.
- `<html lang>` now comes from `APP_LOCALE` instead of being hardcoded `en`.
- `/robots.txt` and `/sitemap.xml`. robots disallows everything when
  `ENVIRONMENT` is not `production`, so a staging copy cannot be indexed
  alongside the real site.
- `/login`, `/register`, `/admin`, `/api` and `/dev` are `noindex`.
- One URL per page: `canonical-url.middleware.ts` 301s HTTP → HTTPS on the
  production host (with HSTS) and `/path/` → `/path`. Before, Cloudflare served
  every page over plain HTTP too, and a trailing slash was a 404. The scheme is
  read from `CF-Visitor`, because `wrangler dev` presents the production host
  over HTTP and trusting the URL looped a local preview.
- A real 404 page (`views/pages/NotFound.tsx`, status 404, `noindex`) for
  missed page requests, instead of the asset layer's empty body.
- JSON-LD: `jsonLd` on `c.render`, serialised safely by `jsonLdScript`, with
  `websiteSchema` and `faqSchema` in `lib/structured-data.ts`. The home page
  emits `WebSite`.
- A default share image: `APP_OG_IMAGE`, plus `scripts/og-image.mjs`, which
  renders one from the site's own name, tagline, colours and logo. Empty by
  default, so no site ships the template's. `og:image:alt`, `twitter:title` and
  `twitter:description` are added.
- The home page's title is `"{APP_TAGLINE} · {APP_NAME}"` rather than the bare
  site name.
- The frugal skill gains `references/seo.md`: what's built in and how to extend
  it, the per-page checklist, titles and descriptions, headings, canonicals and
  the sitemap, the traps above, how to audit a site, and the owner actions code
  can't do. `SKILL.md` has a "Search and sharing" section, and `new-site.md`
  includes the SEO steps.

### Performance

- Staff-only components (sign-in, registration, profile, and with them the
  WebAuthn client and QR-code library) load only on pages that render them,
  through `ISLANDS` in `components/main.ts`. Public-page JavaScript: 178 KB →
  106 KB minified, 52 KB → 34 KB gzipped.
- `public/_headers` caches `main.css` and the hashed chunks for a year. The
  stylesheet URL carries the deployment ID from the new `CF_VERSION_METADATA`
  binding: a Vite `define` can't do this, because `wrangler deploy` bundles
  `worker/` itself. `client.js` keeps one URL, since the chunks import it by
  that URL.
- The auth path ran **four sequential D1 queries on every authenticated
  request** — the user row, then `user_roles`, then `user_roles` again inside
  the permission lookup, then `user_permissions`. `getRolesAndPermissions()`
  now derives both halves from one concurrent query pair, removing the
  duplicate and two of the four round trips. Locally that is ~25% off the
  database-attributable time per page; on remote D1, where each query is a
  network hop, the saving is proportionally larger.
- The theme named Montserrat, Domine and Source Code Pro but never loaded
  them, so every page silently fell back to system fonts. The tokens are now
  honest system stacks — no download, no layout shift, text on the first
  frame — with a note on how to self-host a real typeface without adding a
  font CDN.

### Build environment

Every item here would have broken the Cloudflare build:

- `@hono/zod-validator` 0.5 → 0.9. 0.5 peer-depends on zod 3 while this project
  uses zod 4; Bun tolerated the conflict, npm refuses to install at all.
- All `package.json` scripts are runtime-agnostic — no `bunx`/`bun run` — so the
  build image runs them whichever package manager it selects.
- npm is the canonical package manager (`package-lock.json` committed) because
  it is what the build image detects most reliably. Bun still works locally.
- `.node-version` is `24.18.0`, preinstalled in the build image. `20.11.1` is
  not.
- Dropped `bun-types`; added `tsx` so the repo's scripts run under Node.
  `scripts/create-admin.ts` no longer uses Bun-only APIs.

### Fixed, carried over from the source application

- Login responses returned the raw `users` row, exposing `passwordHash`. Every
  user object now exits the auth service through `toSafeUser()`, which strips
  `passwordHash`, `pin` and `totpSecret` and hydrates roles and permissions.
- The CSRF origin check was pinned to a hardcoded personal domain, via a regex
  whose alternation did not bind as intended. It now compares exactly against
  `ORIGIN` plus localhost.
- `/dev` dumped every table without authentication. It now requires `admin`.
- A `*` permission grant was stored literally, so `requirePermission` failed for
  wildcard roles. It now expands to `PERMISSIONS_AVAILABLE`.
- `verify` needs an explicit algorithm on current Hono versions; signing and
  verification now share one `HS256` constant.
- `deploy:staging` ran `migrate:remote`, which targets production — a staging
  deploy would have migrated the live database.
- `assets.not_found_handling` was `single-page-application`. This app
  server-renders every route, so the SPA fallback swallowed 404s that should
  reach the worker's own handler. Now `none`.
- `JWT_EXPIRY` is documented as **seconds** at every mention. It sets the JWT
  `exp` claim and the cookie `Max-Age` directly, so a millisecond value
  (`86400000`) yields a ~2.7 year session rather than a day.
- `drizzle-orm` 0.43 → 0.45.2, clearing a high-severity advisory. The generated
  migration SQL is byte-identical.
- CI ran `bun test` — Bun's own runner, not the vitest script — and lacked the
  step generating the types its typecheck depends on.

### Removed from the source application

- Its domain: properties, rooms, tenancies, invoices, expenses, bonds, rent,
  billing and PDF generation.
- The legacy `wrangler.toml`, which duplicated and contradicted
  `wrangler.jsonc`.
- Committed secrets and live resource identifiers. `wrangler.jsonc` ships
  placeholders only.
