---
description: Design a new page or look in two stages: an unanchored static sandbox for approval, then a deterministic port into the app.
argument-hint: <page or change, e.g. "the orders dashboard">
---

Design this: $ARGUMENTS

Two stages with a hard gate between them. A small change to a page that
already exists does not need this: follow the frugal skill's
`references/design.md` instead.

## Stage 1: unanchored static sandbox

First, if `PRODUCT.md` is missing, write it here from `design/brief.md` (what
goes in it: the frugal skill's `references/new-site.md`, Step 0). With no
brief either, run `/impeccable shape` to write it with my answers. The skill runs forked and cannot ask me anything, so it stops
with "PRODUCT.md missing" instead.

Invoke the `design-sandbox` skill with the brief above. It runs forked, reads
only `PRODUCT.md`, builds static HTML + Tailwind v4 + small JS modules in
`_sandbox/`, screenshots it with `npm run shots -- --size wide,phone --out
design/sandbox` (1440px and 390px, light and dark), runs `/impeccable critique`, `/impeccable polish` and
`npx impeccable detect _sandbox/` until P0 issues are zero, and writes
`DESIGN.md` with `/impeccable document`.

Do not read the starter UI (`worker/views/`, `worker/components/`,
`examples/`, `docs/reference-archive/`) while Stage 1 is open, and do not
pass any of it to the skill.

### Gate

Stop. Show me the `design/sandbox/*.png` screenshots and `DESIGN.md`, with
the direction in two sentences and any open question. Wait for my approval.
Do not touch `worker/` until I approve. If I ask for changes, run Stage 1
again with them.

## Stage 2: deterministic port

Load the `frugal` skill. `DESIGN.md` is now locked: implement it, do not
redesign it.

1. **Tokens.** Map every `DESIGN.md` token into `worker/index.css`: colours as
   daisyUI's variables in `:root` and `.dark`, everything else under
   `@theme`. Keep the token names the components use (`base-*`, `primary`,
   `success`, `warning`, `error`, `chart-*`). Fonts are self-hosted in
   `public/fonts/` with an entry in `public/_headers`.
2. **Markup.** Port each `_sandbox/*.html` page into server-rendered Hono JSX
   under `worker/views/` (sections in `worker/views/components/sections/`),
   with theme-token classes only.
3. **Behaviour.** Wire interactive flows to HTMX fragments served by Hono
   routes with Zod validation, Drizzle queries scoped by owner, and the
   guards and `AccessControl` RBAC. Only genuinely stateful widgets become
   Lit islands in `worker/components/` (light DOM for Tailwind; shadow DOM
   only for sealed widgets). Register each in `main.ts`.
4. **Motion.** Port each GSAP effect into `registerAnimation()`
   (`worker/components/lib/animations.ts`) so it survives HTMX swaps. Plain
   reveals use the CSS `data-reveal` system.
5. **Reachability.** Follow the frugal skill's registration checklist (router,
   `menuConfig`, permissions, `Resource`, `dev.tsx`, `ui-pages.test.ts`,
   SEO for public pages).

### Verify

1. With `npm run dev` running, `npm run shots -- <paths> --size wide,phone
   --a11y` (`--auth` for signed-in pages) and compare each shot with its
   `design/sandbox/*.png` counterpart at the same width and theme. Fix any
   drift from the sandbox; do not take the chance to redesign.
2. `npx impeccable detect worker/` and fix its P0 findings.
3. Hand the paths to the `design-reviewer` agent and fix what it ranks
   broken.
4. `npm run lint && npm run format && npm run build && npm run test`.
5. Remove `_sandbox/` and `design/sandbox/` (both are git-ignored). Keep
   `DESIGN.md` and `PRODUCT.md`.

Finish by telling me what changed, which sandbox pages became which views,
routes and islands, and anything still open.
