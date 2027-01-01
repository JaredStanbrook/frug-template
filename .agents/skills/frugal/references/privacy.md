## Cookies and consent

Every cookie and local-storage item the site sets is listed once, with its
category, in `worker/core/config/cookies.config.ts`. The banner, the preferences
dialog and the `/cookies` page are built from that list.

- **Strictly necessary** (sign-in, flash messages, the access gate, the
  consent cookie itself) need no consent and are always on.
- **Functional, performance, targeting** are off until the visitor allows
  them. `COOKIE_CATEGORIES` in `wrangler.jsonc` says which of the three the
  site offers; list only what it really uses. Empty means no banner at all.
- **Adding a cookie:** add it to `COOKIES` under its category. Then set it only
  with consent: `allows(c, "performance")` on the server
  (`worker/core/lib/consent.ts`), `window.cookieConsent.allows("performance")` in
  the browser. A `cookie-consent` event fires on `window` when the visitor
  chooses again, so a script can start (or stop) then.
- **Remembered theme is functional.** The theme toggle saves the choice only
  while functional cookies are allowed, and withdrawing them clears it.

**First-party analytics are built in, as the performance category.** Once a
visitor allows performance cookies, `worker/core/components/analytics.ts` reports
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
`worker/core/middleware/access-gate.middleware.ts`; everything else is gated
automatically. `ACCESS_GATE_PATHS` narrows it to some sections
(`"/reports,/beta"`), leaving the rest public; an opened link lands on the
first. A gated route can read `c.var.accessLink` to see whose invitation let
the visitor in. Turning it on for a site with a privacy notice means adding the
`site_access` cookie to that notice.
