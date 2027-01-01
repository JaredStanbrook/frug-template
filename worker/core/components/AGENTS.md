# Client islands and motion (`worker/core/components/`)

Applies under `worker/core/components/`, on top of the root `AGENTS.md` and
`worker/AGENTS.md`. This code runs in the browser. Full detail: the frugal
skill's `references/frontend.md`.

## Lit islands

- Only for state the server cannot hold (WebAuthn ceremonies, theme
  persistence, modals, toasts). Register site islands in `worker/site/client.ts`:
  a top-level import, or a `siteIslands` entry when few pages use it. An
  unregistered element never loads, and nothing errors.
- Light DOM (`createRenderRoot() { return this; }`) for islands styled with
  Tailwind. Shadow DOM only for sealed widgets, styled with `static styles`
  reading inherited `var(--color-*)` tokens and exposing `::part()`.
- Talk to the server through the typed Hono RPC client `api` in
  `lib/utils.ts`, and read errors with `getErrorMessage(res)`.

## Motion

- CSS reveals: `data-reveal` plus the `reveal`/`stagger` utilities
  (`lib/motion.ts`, `worker/index.css` "Motion").
- GSAP: only through `registerAnimation()` in `lib/animations.ts`, never a
  bare `gsap.to()` at module level (HTMX swaps orphan it). It scopes each
  effect in `gsap.context()`, reverts it when HTMX swaps the element out, and
  starts nothing under reduced motion. Attach ScrollTrigger to the timeline,
  not its tweens; use `gsap.quickTo()` for pointer-following.
- A light-DOM island renders after the page's scan, so call `scan(this)` from
  its `firstUpdated()` for animations inside it.
- Every animation has a `prefers-reduced-motion` path where the content is
  complete and still.
