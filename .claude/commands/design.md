---
description: Design or restyle a page with the brand, references, recipes and screenshots, then a design review.
argument-hint: <page or change, e.g. "restyle the orders list">
---

Design this: $ARGUMENTS

Use the `frugal` skill. Follow `.claude/skills/frugal/references/design.md`
from "The loop", in order:

1. Read `design/brand.md` (run `npm run brand` first if it is missing).
2. Name the page's job and pick its recipe in `references/patterns.md`.
3. `npm run ref -- --list <tag>` and study the matching references.
4. For a new page or a big restyle, offer two or three directions and wait
   for a pick, unless I said to just build it.
5. Find before you build: for each section or component, run
   `npm run find -- <tag>`, fetch the strongest candidates, and adapt the
   best fit into theme tokens, Hono JSX and HTMX, crediting it on the file's
   first line (`references/discovery.md`). Use the template's own
   `examples/` section only when no library has a better fit.
6. Make sure `npm run dev` is running, then `npm run shots -- <paths> --a11y`.
   Read the PNGs and any `a11y` lines, check them against the checklist, fix,
   and repeat, at most three rounds.
7. Hand the paths to the `design-reviewer` agent and fix what it ranks as
   broken or a checklist failure.

Finish with `npm run build && npm run test`, and tell me what changed, which
references, recipe and library components it came from (and the candidates
you passed over), and anything still open.
