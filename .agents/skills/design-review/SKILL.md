---
name: design-review
description: "Read-only visual review of pages on this site. Screenshots the given paths in light and dark at desktop and phone width with npm run shots, samples representative captures and investigates failures, and returns ranked findings against the design checklist. Never edits files. Use after building or restyling a page, as Stage 2 verification of the design skill, or when asked how a page looks."
---

# Design review

Review the visual design of pages on a Frugal-template site. Change nothing:
no edits, no commits, no installs. Report only. Run it as a read-only
subagent where the harness supports one; otherwise run it inline and keep to
the same rule.

Input: the paths to review, and whether they need sign-in.

1. Read [the design checklist](../frugal/references/design.md#the-checklist) and `design/brand.md` if it exists. Its Rules section
   outranks general taste. `DESIGN.md`, when present, outranks both.
2. Check the dev server answers: `curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/`.
   If it does not, say so and stop. Starting it is the caller's job.
3. For site-wide review reuse the current inventory report or run
   `npm run shots -- --inventory --a11y`. For focused review run `npm run shots -- <paths> --a11y`, adding `--auth` if the pages need
   sign-in. Note any lines it prints starting with `!`: errors, redirects,
   failed loads and `a11y` violations are findings too.
4. Inspect representative PNGs in `design/shots/` across roles, themes and
   widths, plus failures and suspect states. Identify the images inspected. A harness that cannot read images cannot do this step: say
   so, and report only what the `!` lines and the code show.
5. For each finding, find the view that renders it (feature views/, worker/site/ or worker/core/views/) and the
   line.
6. In the views behind those pages, check what was adapted from a component
   library (the frugal skill's `references/discovery.md`): a file that starts
   with `// Adapted from` must still read only theme tokens and carry no
   library script hook (`x-data`, `data-accordion`, `data-dropdown-toggle`,
   `hs-*`, `data-hs-*`). A hook left behind is broken: the control does
   nothing.

Return findings ranked most severe first. Severity: broken (unreadable,
unusable, cut off, console error) > checklist failure > polish. Each finding
is one line: `[severity] path · theme · size: what is wrong — file:line —
the fix`. Name the token or class to use, not a raw colour. End with what
already works well, in one or two lines, so it is not undone. If there is
nothing to fix, say that plainly.
