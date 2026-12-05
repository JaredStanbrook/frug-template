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
5. Build it in theme tokens.
6. Make sure `npm run dev` is running, then `npm run shots -- <paths>`. Read
   the PNGs, check them against the checklist, fix, and repeat, at most
   three rounds.
7. Hand the paths to the `design-reviewer` agent and fix what it ranks as
   broken or a checklist failure.

Finish with `npm run build && npm run test`, and tell me what changed, which
references and recipe it came from, and anything still open.
