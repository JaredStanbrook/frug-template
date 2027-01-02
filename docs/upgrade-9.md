# Upgrade an existing site to Frugal 9.0.0

Every existing site should check its Worker entry point and kits. This guide
supports sites pinned to **8.2.0**. The Notes changes developed as 8.2.1 ship
in 9.0.0. For older releases, follow [template versions](template-versions.md)
and upgrade to 8.2.0 first with `npm run template -- upgrade 8.2.0`. Resolve
earlier manual steps, test and commit separately. Never change the pin by hand.

## Prepare a local branch

Use Git with merge-tree support (2.38+), Node 26.15.1 and npm. Start in a
clean site checkout on main. Keep the same shell for all commands. Stop on
errors. Do not push intermediate commits. Use the **9.0.0 updater** because
the 8.x updater does not check which router the Worker mounts.

```sh
git switch main
git pull --ff-only origin main
test -z "$(git status --porcelain)"
node -e 'require("node:assert").strictEqual(require("./frugal.json").version,"8.2.0")'
git switch -c upgrade/frugal-9
base=$(git rev-parse HEAD)
release=$(mktemp -d)
git clone --branch v9.0.0 https://github.com/JaredStanbrook/frug-template.git "$release"
git -C "$release" rev-parse --verify refs/tags/v8.2.0
node scripts/checkout.ts
npm ci
npm run kit list
git grep -n 'app\|route(' -- worker/index.ts
```

A configured site reports `site`. Resolve unexpected configuration before
deployment. For every installed kit, check kits/&lt;name&gt;/kit.json. Its
`frug` range must include 9.0.0. Obtain a tested compatible release from the
maintainer before proceeding. A bound of `<9.0.0` blocks startup. Do not
widen it yourself. Follow [kit instructions](kits.md) for kit migrations.

## Prepare custom sites

Stock sites already import and mount core. Skip the entry change if these
lines are present at top level in worker/index.ts.

```ts
import routes from "./core/app";
worker.route("/", routes);
```

For a copied worker/site/app.tsx, compare it with worker/core/app.tsx. Record
the paths, guards, middleware, layout and page differences. Preserve Worker
setup, database, authentication and asset handlers. For the standard copied
import run the following. For other names or aliases edit the two lines above
manually and commit the entry change. Keep the old router for comparison.

```sh
node -e 'const fs=require("node:fs"),p="worker/index.ts";fs.writeFileSync(p,fs.readFileSync(p,"utf8").replace("./site/app","./core/app"))'
git add worker/index.ts
git commit -m "refactor: mount the shared router locally"
```

Sites with all examples stripped or all Notes files intact need no Notes
preparation. If you kept other examples but removed **all** Notes code,
temporarily restore the four changed paths for the three-way merge. Only run
this block when worker/features/notes is absent. If you retained a subset,
review upstream changes path by path and preserve your edits.

```sh
test ! -e worker/features/notes
git -C "$release" archive v8.2.0 worker/features/notes/routes.tsx worker/features/notes/service.ts worker/features/notes/tests/notes.test.ts worker/features/notes/tools.ts | tar -xf -
git add worker/features/notes
git commit -m "chore: temporarily restore upstream Notes merge inputs"
```

## Apply the upgrade

```sh
node "$release/scripts/template.ts" upgrade 9.0.0 --from "$release"
git diff --cached --stat
```

Require `Core matches target release`. If the updater reports conflicts,
resolve the listed site differences on this branch, commit and retry. If you
temporarily restored Notes, remove only those four files now with
`git rm -f worker/features/notes/{routes.tsx,service.ts,tests/notes.test.ts,tools.ts}`
in Bash or Zsh. Custom Notes callers must pass the authenticated actor
(id, roles, permissions) to listNotes and createNote. Replace ownedBy with
getNoteForEdit, updateNote or deleteNote from worker/features/notes/service.ts.

## Move custom behavior

Keep defaults for unused options. In worker/site/router.ts a site with a
late slug router exported as fallbackRoutes from worker/site/fallback.ts
can use this complete file. Omit both write options to preserve 8.2.0
webhook behavior. For a site deliberately choosing strict writes with the
example kit's public POST hook, use the two optional lines shown here.

```ts
import type { SiteRouting } from "@server/site-routing";
import { fallbackRoutes } from "./fallback";

export const routing: SiteRouting = {
  strictBrowserWrites: true,
  machinePostPaths: ["/example/hook"],
  fallbackRoutes,
};
```

- **gateSettings** runs before route checks. For legacy flags declare your
  site variables in worker/site/vars.ts and add a property such as
  `gateSettings: (env) => ({ ACCESS_GATE: gateMode(env), OWNER_NAME: env.OWNER_NAME || env.APP_NAME || "the admin" })`.
  Import your site's gateMode helper. Map legacy on with locking to session,
  on without locking to link, preserve session and link, otherwise use off.
- **strictBrowserWrites** disables the public kit machine request exception.
  Leave it unset for stock webhooks. Strict sites that need no exceptions
  should omit machinePostPaths, as bill-tracker does.
- **machinePostPaths** in strict mode allows only exact POST paths also
  declared public by the kit. No subpaths or wildcards. Requests with a
  signed-in user, Cookie, Origin, Referer, Sec-Fetch-Mode or Sec-Fetch-Site
  receive no exception. Keep webhook signature verification in the handler.
  Replace the example with the actual kit path. Cross-origin writes stay blocked.
- **invitationAnalytics** takes an async function (context, ownerId) returning
  a Response. Import your handler and register it as `invitationAnalytics`.
  Remove its old mount. Core accepts an admin or a live invitation on GET
  /admin/analytics only. Keep feature permission checks and filter SQL by the
  supplied ownerId. Include that path in ACCESS_GATE_PATHS for gated sites.
  Stock analytics moves to /admin/traffic. Update links and user journey URLs.
  Do not register either path in adminRoutes.
- **fallbackRoutes** accepts a Hono app for broad slugs. Move it out of
  siteRoutes. It runs after named pages, kits and APIs. Call next() for misses.
- In worker/site/routes.ts keep ordinary pages in siteRoutes and admin features
  in adminRoutes. Keep profile sections in worker/site/profile.ts.
  In worker/site/presentation.ts replace re-export paths with site views for
  Layout, EnterPage, GonePage, AccessPage, AccessLinkRow, AnalyticsPage, RANGES,
  UserJourneyPage and LogsPage as needed. Preserve gateDescription and logsTitle.
  Move custom logs markup to a view accepting logs of type LogEntry[] from
  @views/admin/Logs. Core supplies only display name and email for joined users.

Register each new page GET in the sitePages array in worker/site/pages.ts.
For the example slug, insert this line before the comment about including every
mounted page GET. Use a real synthetic fixture path for your own site.

```ts
  { route: "/:slug", path: "/house", role: "visitor" },
```

Point tests and helpers importing site/app to core/app. Search with
`git grep -n 'site/app' -- worker tests`. Remove the unused copy with
`git rm worker/site/app.tsx` and remove only verified unused renderer and
route copies. Keep custom views. Never patch worker/core locally.

## Verify and ship

No template database migrations, backfills, binding or cookie changes are
required from 8.2.0. Review any independent site migrations separately.
Bill-tracker's account protection requires its own 0008 trigger before rollout.

```sh
npm run kit doctor
diff -qr "$release/worker/core" worker/core
npm run lint
npm run format
npm run build
npm run test
```

Exercise worker/index.ts with tests/utils/workerApp.ts or `npm run dev`.
Check anonymous /profile redirects to /login, authenticated /profile loads,
admin analytics stays private, /dev and /dev/json return 404 by default and
custom slugs cannot shadow /profile. Test your kit hooks, invitation expiry,
revocation and nearby admin URLs if used. Review the entire branch before
shipping. Stage any intended new files explicitly before the integration commit. The following creates one reversible commit on main locally.

```sh
git add -u
git status --short
git diff --cached "$base" --check
git commit -m "refactor: integrate Frugal 9"
git switch main
git merge --squash upgrade/frugal-9
git commit -m "chore: upgrade site to Frugal 9.0.0"
upgrade_sha=$(git rev-parse HEAD)
echo "$upgrade_sha"
```

Save the last printed SHA. Push with `git push origin main` only when ready
to deploy. Verify the build, migration status and the same public URLs.

## Roll back

Before shipping, return to the original clean main checkout or use a separate
worktree at the saved base commit. After shipping, revert the **squash commit**
to restore the pin, Worker and registrations together. Set `upgrade_sha` to the saved SHA. Preserve independent safety changes and migrations.

```sh
git switch main
git pull --ff-only origin main
git revert --no-edit "$upgrade_sha"
npm run lint && npm run format && npm run build && npm run test
git push origin main
```

Keep published tags intact. Correct database issues with forward migrations.
