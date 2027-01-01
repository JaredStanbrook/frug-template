# Upgrade an existing site

Use this workflow in the site repository. Read [Template versions](../../../../docs/template-versions.md)
for how the upgrade command handles release tags, conflicts and excluded paths.

Use `npm run template -- upgrade` for the three-way release merge. It omits
drizzle/, kits/, CHANGELOG.md, frugal.json and design/brand.md. Generate
site migrations locally and document any manual migration step.

## Compare the releases and the site

1. Read the site's instructions and `frugal.json`. Check `git status --short`
   and record the site's starting commit. Work on a clean branch or isolated
   worktree. Keep pending site edits intact and include them in the comparison
   if they affect the upgrade. Never discard or stash them automatically.
2. Run `npm run template` to fetch the release tags and read the changelog
   sections since the pinned version. Use the latest published release unless
   the owner specified a target. If the site has no pin or its pin is invalid,
   follow the older-site procedure in Template versions and confirm the
   identified baseline before pinning.
3. Substitute the actual version numbers for `<from>` and `<to>` below.
   Read the commit subjects and bodies for intent. Use the tag-to-tag diff
   as the record of what ships, then compare the same affected paths with
   the site's starting state.

   ```sh
   git log --reverse --format='%h %s%n%b' frugal/v<from>..frugal/v<to>
   git diff --name-status --find-renames frugal/v<from> frugal/v<to>
   git diff frugal/v<from> frugal/v<to> -- <affected-paths>
   git diff frugal/v<from> HEAD -- <affected-paths>
   ```

4. Decide which changes apply to the site before merging. Apply shared
   fixes and compatible updates. Adapt overlapping changes around the site's
   implementation and keep intentional omissions. Follow callers when a
   template file moves or disappears. Identify required runtime, dependency,
   kit, schema, configuration and data changes from the diff and release notes.
5. Search the site for equivalent behavior outside the release diff,
   including renamed files, copied examples and skipped kits. For upgrades
   to or within 7.x, follow the [site review checklist](../../../../docs/upgrade-7.md#review-equivalent-code-in-the-site-repository).
   If the local guide predates the target, read the target copy with
   `git show frugal/v<to>:docs/upgrade-7.md` when available. Track each
   applicable fix through its site callers and tests, even on a clean merge.

## Integrate and verify

1. Run `npm run template -- upgrade <to>` from the clean site branch to apply
   the reviewed release. Examine the staged and unstaged diff against the
   starting commit, including merges without conflicts. Review the command's
   skipped paths and edited files it removed or replaced. Recover site
   behavior from the starting commit if a removal or replacement lost it.
2. Give the site's code and requirements precedence. Keep its product
   behavior, routes, design, integrations, runtime bindings, kit registry and
   data. Port the intent of applicable upstream fixes into the site's code.
   If a required migration conflicts with the site, adapt the site
   implementation and verify its behavior. Ask the owner only when resolving
   the conflict requires a product decision or an irreversible action.
3. Apply relevant release notes. Resolve dependency changes in
   `package.json` and regenerate the lockfile with
   `npm install --package-lock-only` if needed, then use `npm ci`. Check
   installed kit compatibility and keep real site bindings in place. For
   schema changes run `npm run gen` to create the site's own migration.
   Inspect upstream migrations for data steps to adapt and test locally.
   Keep production configuration and data changes pending approval.
4. Verify the final diff and the recorded version, and check for unresolved
   conflicts. Run lint, format, build and tests, then exercise affected site
   flows and inspect UI screenshots where relevant. Report the version range,
   what was adopted or adapted, intentional differences, verification results
   and any manual steps. A version bump alone does not establish completion.

## Consider contributing back

Look for generally useful fixes or improvements the site already made,
especially when they solve a problem the latest template still has. Compare
the site's implementation with the latest template first. If the change
belongs upstream, describe the evidence and the smallest generic change.
Keep it out of the site upgrade diff unless needed by the site. When
authorized to work on the template, implement and verify it there as a
separate change. Exclude site branding, credentials, bindings and business
logic. Follow the template's release rules and get approval before pushing
or deploying.
