---
name: frugal
description: "Use when setting up a new Frugal site, upgrading one, or adding a major feature (new tables, route groups or page sets)."
---

# Frugal

Follow the root and applicable nested AGENTS.md once. Check the checkout
before building. Keep setup, upgrade and feature work separate.

## New site

Follow [new-site.md](references/new-site.md) from the top, including its
short path for an as-is site or starter kit. Resolve storage with
[bindings.md](references/bindings.md) before configuration.
Strip examples first in design Stage 2 after approval. Keep them for as-is and starter-kit setup.

## Upgrade an existing site

Read [references/template-upgrade.md](references/template-upgrade.md) before
running the upgrade command. Compare the pinned and target releases and read
the commits between them. Use the site's implementation when changes overlap,
and adapt applicable template fixes to it. Review skipped paths and cleanly
merged changes as well as conflicts. Evaluate reusable site improvements for
a separate template contribution.

## Major feature

Identify the affected routes, data, ownership and UI. Follow the
[registration checklist](references/registration.md) for each vertical
slice. Use worker/AGENTS.md to select just the relevant backend and frontend
sections. For new pages, a new look or a major restyle use the
[design skill](../design/SKILL.md) before implementing the UI.
