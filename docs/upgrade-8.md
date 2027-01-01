# Upgrade a site to Frugal 8

Use a clean branch and a backup of the starting commit. Review the release
diff and [move map](move-map.md). Check installed kit manifests with their
maintainers for version 8 support before proceeding. Leave generated
kits/index.ts alone. For older sites complete the [7.x review](upgrade-7.md).

## Bootstrap the safe upgrader

The old upgrade command can discard site edits on moved files. Fetch and
review the target release first. Run the new script from a temporary
directory with the site as the working directory. This keeps the site's
own scripts intact for the three-way merge. Use Node 24+ and Git 2.38+.

```sh
npm run template
target=8.1.0
git show "frugal/v$target:scripts/template.ts"
git show "frugal/v$target:scripts/lib/examples.ts"
upgrade_dir=$(mktemp -d)
git archive "frugal/v$target" scripts/template.ts scripts/lib/examples.ts | tar -x -C "$upgrade_dir"
node "$upgrade_dir/scripts/template.ts" upgrade "$target"
```

If the merge stops, compare the reported paths in HEAD and both release
tags. Preserve custom code in a site-owned module on the branch before
restoring any conflicting template file to its base shape. Commit the
reconciliation and retry. Never pin past an unresolved change.

## Verify the result

- Inspect `git diff --cached --find-renames`. Check renamed, deleted and
  locally copied files for lost behaviour. Git cannot infer every move or
  rewrite imports in site-only files. Update relative paths. The @server,
  @views and @components aliases still address shared code.
- Move site domains to worker/features/<name>/ and wire them through the
  [registration checklist](../.agents/skills/frugal/references/registration.md).
  Keep custom grants, links, profile panels and tools outside demo markers.
  Check the homepage in worker/site/Home.tsx and all existing route guards.
- On stripped sites run `npm run strip-examples -- --check`. Preserve the
  retained note schema unless deletion was already approved. No database
  change, new binding or backfill is required by the move itself.
- Run `npm run kit -- doctor`, `npm run lint`, `npm run format`,
  `npm run build` and `npm test`. Exercise site-specific flows, including
  profile security controls and authorised and denied MCP requests.
  Verify the pin and review staged and unstaged changes before committing.
