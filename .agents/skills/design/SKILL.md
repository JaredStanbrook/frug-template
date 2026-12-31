---
name: design
description: "Design a new page, a new site look or a big restyle in two stages: an unanchored static sandbox in _sandbox/ for the owner's approval, then a deterministic port into the app. Use when asked to design or redesign a page or the site's look. Not for small changes to an existing page (use the frugal skill's references/design.md)."
argument-hint: <page or change, e.g. "the orders dashboard">
---

Design this: $ARGUMENTS (the page or change named in the request; harnesses
that do not substitute arguments leave this placeholder, so read the request).

Two stages with a hard gate between them. A small change to a page that
already exists does not need this: follow the frugal skill's
`references/design.md` instead.

## Stage 1: unanchored static sandbox

First, if `PRODUCT.md` is missing, write it here from `design/brief.md` (what
goes in it: the frugal skill's `references/new-site.md`, Step 0). With no
brief either, interview me and write it (the `impeccable` skill's shape step
does this where it is installed). Stage 1 may run as a subagent that cannot
ask me anything, so it stops with "PRODUCT.md missing" instead.

Run the `design-sandbox` skill with the brief above, in a fresh context: as a
subagent where the harness supports one (Claude Code forks it automatically;
in OpenCode, delegate to the `general` subagent), otherwise in a new session.
It reads `PRODUCT.md` and the [behaviour contract](references/contract.md), builds static HTML + Tailwind v4 + small JS
modules in `_sandbox/`, screenshots it with `npm run shots -- --size
wide,phone --out design/sandbox` (1440px and 390px, light and dark), runs the
`impeccable` critique and polish and `npx impeccable detect _sandbox/` until
P0 issues are zero, and writes `DESIGN.md`.

Do not read the starter UI (`worker/views/`, `worker/components/`,
`examples/`) while Stage 1 is open, and do not
pass any of it to the skill.

### Gate

For a site-wide design require both home and the complete system sheet.
For one page in an established look, approve only the requested scope.
Stop. Show me the `design/sandbox/*.png` screenshots and `DESIGN.md`, with
the direction in two sentences and any open question. Wait for explicit approval of all deliverables.
Do not touch `worker/` until I approve. If I ask for changes, run Stage 1
again with them.

## Stage 2: deterministic port

Follow the [UI rules](../frugal/references/ui.md). `DESIGN.md` is now locked: implement it, do not
redesign it.

1. **Strip examples.** After approval, before tokens or views, run
   `npm run strip-examples` per [Step 5](../frugal/references/new-site.md#step-5--strip-the-scaffolding).
2. **Tokens.** Map every `DESIGN.md` token into `worker/index.css`: colours as
   daisyUI's variables in `:root` and `.dark`, everything else under
   `@theme`. Keep the token names the components use (`base-*`, `primary`,
   `success`, `warning`, `error`, `chart-*`). Fonts are self-hosted in
   `public/fonts/` with an entry in `public/_headers`.
3. **Foundation.** For site-wide work follow the [port checklist](references/port.md).
   Replace the standard shell presentation, navigation and footer, then build
   shared components from the approved sheet. For a scoped page reuse the shell.
4. **System pages.** Apply shared presentation to all system pages in scope.
   Keep the sheet as a reference only.
5. **Feature pages.** Port home and feature pages in scope to server-rendered
   Hono JSX under `worker/views/` with theme-token classes only.
6. **Behaviour.** Wire interactive flows to HTMX fragments served by Hono
   routes with Zod validation, Drizzle queries scoped by owner, and the
   guards and `AccessControl` RBAC. Only genuinely stateful widgets become
   Lit islands in `worker/components/` (light DOM for Tailwind; shadow DOM
   only for sealed widgets). Register each in `main.ts`.
7. **Motion.** Port each GSAP effect into `registerAnimation()`
   (`worker/components/lib/animations.ts`) so it survives HTMX swaps. Plain
   reveals use the CSS `data-reveal` system.
8. **Reachability.** Follow the [registration checklist](../frugal/references/registration.md) (router,
   `menuConfig`, permissions, `Resource`, `dev.tsx`, `ui-pages.test.ts`,
   SEO for public pages).

### Verify

Run `npm run strip-examples -- --check`. Fix any leftovers.

1. For site-wide ports follow the inventory gate in the frugal
   [design checklist](../frugal/references/design.md#the-checklist). For focused ports with `npm run dev` running, `npm run shots -- <paths> --size wide,phone
   --a11y` (`--auth` for signed-in pages) and compare each shot with its
   `design/sandbox/*.png` counterpart at the same width and theme. Fix any
   drift from the sandbox; do not take the chance to redesign.
2. `npx impeccable detect worker/` and fix its P0 findings.
3. Review the paths with the `design-review` skill (as a subagent where
   supported; Claude Code has it as the `design-reviewer` agent) and fix what
   it ranks broken.
4. `npm run lint && npm run format && npm run build && npm run test`.
5. Remove `_sandbox/` and `design/sandbox/` (both are git-ignored). Keep
   `DESIGN.md` and `PRODUCT.md`.

Include the completed page checklist for a site-wide port.
Finish by telling me what changed, which sandbox pages became which views,
routes and islands, and anything still open.
