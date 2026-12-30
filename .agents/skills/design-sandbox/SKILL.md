---
name: design-sandbox
description: "Stage 1 of the design skill's two-stage workflow. Builds an unanchored static design in _sandbox/ from PRODUCT.md and the behaviour contract, screenshots it, critiques and polishes it, and writes DESIGN.md. Run it in a fresh context (a subagent where the harness has one) so the existing starter UI never enters it. Invoked by the design skill; not for editing existing pages."
# Claude Code: run in a forked subagent. Other harnesses ignore these two keys.
context: fork
agent: general-purpose
---

# Stage 1: unanchored static sandbox

Design brief: $ARGUMENTS (the page or change the `design` skill was asked
for; harnesses that do not substitute arguments pass it in the request).

Work in a fresh context on purpose: a subagent where the harness supports
one, otherwise a new session or, at least, a session that has not read the
starter UI. Build a new design from the product, not from anything this
repository already looks like.

## What you may read

- `PRODUCT.md` for content and intent.
  If it is missing, stop at once and return only "PRODUCT.md missing": run
  as a subagent, this skill cannot ask the user anything. The `design` skill
  writes it before starting Stage 1.
- The [behaviour contract](../design/references/contract.md). For a site-wide
  look build both home and the complete system sheet. For an individual page
  apply only relevant requirements.
- Files you create under `_sandbox/` and `design/sandbox/`.
- Skill documentation (`impeccable`, `make-interfaces-feel-better`,
  `gsap-*`) for method, where those skills are installed. They are optional
  third-party skills (see `docs/agents.md`); without them, apply the same
  standards from the root `AGENTS.md` by hand.

Never open `worker/`, `examples/`,
`design/references/`, `design/brand.md`, `worker/index.css`, `public/` or any
screenshot of the current site. If you catch yourself needing one, the answer
is in `PRODUCT.md` or is a decision for you to make.

## Build

1. Follow Impeccable's "Build something new" flow. Commit to one
   domain-authentic aesthetic direction and say why it fits the product.
2. Tokens first, in `_sandbox/tokens.css` as CSS custom properties: OKLCH
   colours, neutrals tinted toward the brand hue (no pure grey, black or
   white), fluid type and spacing with `clamp()`, radii, shadows, motion
   durations and easings. Full light and dark sets, the dark one on `.dark`.
   Each page's `<head>` sets that class from the system setting before first
   paint, as the app does, so a dark-mode screenshot is dark:

   ```html
   <script>
     matchMedia("(prefers-color-scheme: dark)").matches &&
       document.documentElement.classList.add("dark");
   </script>
   ```
3. Pages as static HTML in `_sandbox/*.html` (`index.html` first), styled with
   Tailwind v4 utilities. `_sandbox/style.css` starts:

   ```css
   @import "tailwindcss" source(none);
   @import "./tokens.css";
   @source "./";
   @custom-variant dark (&:where(.dark, .dark *));
   ```

   Behaviour in small ES modules (`_sandbox/*.js`), one per interaction. GSAP
   may be imported from `gsap`; scope each effect in `gsap.context()` and give
   it a `prefers-reduced-motion` path where the content is complete and still.
4. Design every state, not only the happy path: empty, loading, error,
   long content, signed in and signed out where they differ.
5. Hold the root `AGENTS.md` precedence: WCAG 2.2 AA (contrast in both
   themes, visible labels, targets of at least 44px, reduced motion), then
   craft (concentric radii, balanced headings, pretty body text,
   `tabular-nums`, named transition properties, no `transition: all`).

## Verify

`npm run dev` serves the sandbox at `http://localhost:3000/_sandbox/`. Start
it in the background if it is not running.

1. Screenshot every sandbox page, light and dark, at 1440px and 390px wide:

   ```bash
   npm run shots -- /_sandbox/index.html /_sandbox/system.html \
     --size wide,phone --out design/sandbox --a11y
   ```

   It writes `design/sandbox/<page>.<theme>.<size>.png` and a contact sheet,
   with the same tool Stage 2 uses, so the stages compare like for like.
   Substitute the requested paths for a single-page design. Inspect a home
   and sheet sample spanning both widths and themes, plus any flagged states.
2. Run the `impeccable` skill's critique, then its polish, then
   `npx impeccable detect _sandbox/`. Fix and repeat until it reports zero P0
   issues and the screenshots hold up.
3. Use the `impeccable` skill's document step to write `DESIGN.md` at the
   repository root:
   the direction, every token with its light and dark value, type scale,
   spacing, radii, motion, components and their states.

## Hand back

Stop here. Do not touch `worker/` or anything outside `_sandbox/`,
`design/sandbox/` and `DESIGN.md`. Return: the direction in two sentences,
the list of screenshot paths, the `DESIGN.md` path, the last
`impeccable detect` result, and any open question for the user.
