# Template versions

Before upgrading from 8.x, follow the [Frugal 9 migration guide](upgrade-9.md).

Every site built from this template records which template release it started
from, so it can later see what has changed and pull those changes in.

## How it works

- **`frugal.json`** at the repo root holds the template's address and a
  version, e.g. `0.2.0`. In the template it is the current release. A site
  made from the template copies it with everything else, so the site knows
  its starting version without anyone writing it down. Do not edit it by hand.
- **Each template change is a release.** A pull request to the template bumps
  `frugal.json` (semver: patch for fixes, minor for features, major for
  anything a site must change to keep working) and adds a
  `## [<version>] - <date>` section to `CHANGELOG.md`. CI refuses a pull
  request that does neither.
- **Merging to `main` tags it.** Once CI passes, `template-release.yml` tags
  the commit `v<version>` and publishes the changelog section as a GitHub
  release. Those tags are what sites upgrade between.

## Upgrading a site

Upgrading to or within 7.x? Follow the [Frug 7 upgrade notice](upgrade-7.md) for the
required security fixes, htmx 4 migration and [site-specific htmx and Zod review](upgrade-7.md#review-equivalent-code-in-the-site-repository).

Agents should follow the [frugal upgrade workflow](../.agents/skills/frugal/references/template-upgrade.md)
to review release diffs and commit descriptions, preserve site behavior,
and verify the integrated upgrade.

```bash
npm run template                  # what is new since this site's version
npm run template -- upgrade       # apply everything up to the latest release
npm run template -- upgrade 0.3.0 # or stop at a given release
```

`upgrade` fetches the template's tags into `refs/tags/frugal/*` (so they never
clash with the site's own tags), takes the template's diff between the site's
version and the target, and uses Git's rename-aware three-way merge.
Conflicts stop the upgrade and list affected paths before applying the result.
The pin advances after successful application. Review the staged diff and
run the project checks before committing. **For upgrades from before 8,
first follow [the v8 bootstrap](upgrade-8.md).**

Not applied:

- **`drizzle/`.** Migration numbers belong to each repo, so a template
  migration would collide with the site's own. The schema files in
  `worker/core/schema/` are patched instead: run `npm run gen` and the site writes
  its own migration for the change. `npm run gen` writes structure only, so
  the template's new migrations are listed too: copy any hand-added data step
  in them (an `UPDATE` backfill, say) into the site's migration.
- **`CHANGELOG.md` and `frugal.json`.** The site's own. The template's
  changelog for the releases applied is printed instead.
- **`design/brand.md`.** The site's own brand; the template's file is the
  brand of the template's own site.
- **Template examples on stripped sites.** When the example directory and
  Notes entry point are gone, the command excludes example paths and removes
  marked blocks from both releases before merging. Run `npm run strip-examples -- --check`
  after the upgrade to catch any newly listed demo files.
- **`kits/`.** The site's installed starter kits. Only the registry,
  `kits/index.ts`, is added, and only to a site that has none yet.

Read each printed changelog section: it names anything that has to be done by
hand, such as a new var to set in the dashboard.

## Sites made before versioning

A site with no `frugal.json` was made before versions existed, and may carry
any mix of template changes ported by hand. Which release it matches has to be
worked out by hand once:

1. Copy `scripts/template.ts`, `scripts/lib/examples.ts` and the `"template"` script in `package.json`
   from the template into the site.
2. `npm run template -- guess` lists how many lines the site differs from each
   release. The site's own features add to every row, so treat it as a hint.
3. Read the template's `CHANGELOG.md` and find the newest release whose
   changes the site already has in full. When unsure, pick the older one: an
   upgrade re-applies a change the site already has as a conflict you can
   resolve, but never brings back a change it skipped.
4. `npm run template -- pin <version>` writes `frugal.json`. Commit it.

From then on the site upgrades like any other.

## Local upgrade rehearsal

In a clean disposable site worktree, run the following with the new script.

```sh
npm run template -- upgrade 8.2.0 --from ../frug-template
git diff --cached --stat
npm run test -- tests/worker-app.test.ts
```

Supply a trusted local Git checkout containing both version tags. The script
keeps rehearsal refs under `refs/frugal-local/` and preserves the site's template
URL. Only tags advertised by this source qualify. Compare the printed commit
with the intended release. HEAD and uncommitted changes outside the tag are
excluded. The staged pin advances on success, so keep rehearsals isolated.

Review any paths where the merged core differs from the target after example
stripping. A site may intentionally override those paths. Also check the running
application because a site can mount different routes with identical core files.
Before shipping, repeat against the published release in a clean worktree
without `--from` and compare the staged trees with `git write-tree`.

## Worker integration tests

Use `createWorkerApp()` from `tests/utils/workerApp.ts` for tests that require
real middleware, auth and D1 transactions. Call `login()` once for an admin
cookie, then `call(path, { headers: { cookie } })`. Pass test bindings as a third
argument. The helper supplies a same-origin header, memory KV and a missing-asset
stub. It loads site migrations into a temporary local D1 database. Use `db` to
seed data or install a failing trigger. Always await `close()` in a finally block.
See `tests/worker-app.test.ts` for logout replay and rollback checks.
