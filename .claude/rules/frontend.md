---
paths:
  - "worker/views/**"
  - "worker/components/**"
  - "worker/index.css"
  - "public/**"
  - "_sandbox/**"
  - "examples/**"
---

# UI rules

Precedence between these, `PRODUCT.md`, `DESIGN.md` and the design skills is
in the root `CLAUDE.md`. Full detail: the frugal skill's `references/frontend.md`
and `references/styling.md`.

## Hono JSX and HTMX (`worker/views/`)

- Views run on the server: pure functions of props, no database, no browser
  APIs. Every fragment HTMX targets has a stable `id`.
- Prefer a server-rendered HTMX fragment to client state.
- One `<h1>` per page, no skipped heading levels.

## Tailwind v4

- Configured only through `@tailwindcss/vite` and CSS (`@theme`, `@plugin`,
  `@source`) in `worker/index.css`. There is no `tailwind.config.*`; do not
  add one.
- Theme tokens only (`bg-base-100`, `text-base-content/70`, `primary`,
  `success`, `warning`, `error`). No palette colours, no shadcn names
  (`bg-card`), no unprefixed daisyUI components (`d-btn`). `DESIGN.md` tokens
  land as the variables in `:root` and `.dark`, never as classes sprinkled
  through markup.
- Whole class names only: map a value to a class, never interpolate one.

## Accessibility (WCAG 2.2 AA, outranks decoration)

- Text contrast 4.5:1 (3:1 for large text and UI edges) in both themes.
- Every control has a visible label; placeholder text is not one.
- Interactive targets at least 40px; the template's standard is `h-11` (44px).
- No hover-only control. Visible focus (`focus-visible:ring-2 ring-primary`).
- Every animation has a `prefers-reduced-motion` path where the content is
  complete and still.

## Craft

- Nested corners are concentric: outer radius = inner radius + padding.
- `text-wrap: balance` on headings (`text-balance`), `pretty` on body copy
  (`text-pretty`), `tabular-nums` on figures that line up.
- Transitions name their properties (`transition-colors`, `transition-[opacity,translate]`).
  Never `transition: all` (`transition-all`) or `will-change: all`.

## Lit islands (`worker/components/`)

- Only for state the server cannot hold. Register each in
  `worker/components/main.ts`: a top-level import, or an `ISLANDS` entry when
  few pages use it.
- Light DOM (`createRenderRoot() { return this; }`) for islands styled with
  Tailwind. Shadow DOM only for sealed widgets, styled with `static styles`
  reading inherited `var(--color-*)` tokens and exposing `::part()`.

## Motion

- CSS reveals: `data-reveal` plus the `reveal`/`stagger` utilities
  (`worker/components/lib/motion.ts`, `worker/index.css` "Motion").
- GSAP: only through `registerAnimation()` in
  `worker/components/lib/animations.ts`, never a bare `gsap.to()` at module
  level (HTMX swaps orphan it). Official `gsap-*` skill guidance wins over
  third-party examples: context cleanup, ScrollTrigger on the timeline,
  `gsap.quickTo()` for pointer-following.

## Static assets

- Files under `public/` and the client build are matched by Cloudflare's
  asset layer before the Worker runs (no `run_worker_first`), so they cost no
  Worker request. Hashed chunks and fonts are cached for a year in
  `public/_headers`; a new self-hosted font gets a new file name and an entry
  there.
