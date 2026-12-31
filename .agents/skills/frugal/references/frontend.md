# Frontend: server views and client islands

Two kinds of "frontend" live in this repo and they run in different places.
Confusing them is the most common source of frontend bugs here.

## Contents

- [The two halves](#the-two-halves)
- [Server views](#server-views)
- [HTMX](#htmx)
- [Client islands](#client-islands)
- [The layout shell](#the-layout-shell)
- [SEO](#seo)
- [Formatting](#formatting)
- [The build](#the-build)

## The two halves

|          | `worker/views/`                            | `worker/components/`         |
| -------- | ------------------------------------------ | ---------------------------- |
| Runs     | In the Worker, per request                 | In the browser               |
| Is       | Hono JSX → an HTML string                  | Lit custom elements          |
| Can      | Read props                                 | Hold state, use browser APIs |
| Cannot   | Hold state, use `window`/`document`, fetch | Read the database            |
| Built by | `vite build` (server bundle)               | `vite build --mode client`   |

**Default to `views/`.** Reach for a client component only when the server
genuinely cannot do the job — a WebAuthn ceremony, `localStorage`, a modal's
open/closed state. Everything else is a server render plus an HTMX swap, and
keeping it that way is what makes this stack fast and debuggable.

`views/` JSX is not React. There is no `useState`, no `useEffect`, no event
handler props. A view is a pure function of props that returns markup.

## Server views

Group by feature. Export the page, list and individual rows separately
for swaps. Use class, not className. Follow the file's
JSX or hono/html style. Tagged html escapes values and renders arrays in order.
Keep pages in worker/views/pages/, shared atoms in worker/views/components/
and helpers in worker/views/lib/utils.ts. Follow frugal Where to work for
props, formatting and swap IDs.

## HTMX

- Keep action and method for no-JS forms. Put hx-get/hx-trigger on each
  filter with hx-include="closest form". Use hx-post or hx-delete for mutations,
  hx-vals for extras, hx-confirm before deletion and hx-target for the swap.
  Use outerHTML plus an empty successful response to remove a row.
  hx-swap-oob updates another element in the response.
- This template uses htmx 4. Attribute inheritance is explicit, including
  `hx-boost:inherited` on main. Keep full pages available for boosted navigation
  and Back/Forward. For a search fragment, check `HX-Target` in `tag#id` format
  and vary the response by that header.
- `worker/components/main.ts` preserves existing content on HTTP errors and
  shows a toast. Opt a specific form into swapping validation HTML with
  `hx-status:422="swap:outerHTML push:false"` when it returns that fragment.
  Browser events use colon-separated names such as `htmx:after:swap`.
  Reuse the entry module for swap hooks such as icon refresh.
- Bundle dependencies via main.ts, never CDN scripts in Layout. For inline
  rendering use window.renderIcons(). tests/icons.test.ts checks literals,
  renderIcons warns for unknown dynamic names.

## Client islands

A Lit element is justified when state cannot live on the server. Existing ones:
`<theme-provider>` and the theme toggle (`localStorage`), `<app-toaster>`
(transient queue), `<auth-login>` / `<auth-register>` / `<totp-setup-button>`
(WebAuthn and multi-step flows), `<nav-user-menu>`,
`<profile-islands>`.

```ts
import { LitElement, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";

@customElement("thing-picker")
export class ThingPicker extends LitElement {
  @property({ type: String, attribute: "selected-id" }) selectedId = "";
  @state() private open = false;

  // Light DOM, so Tailwind classes apply. Shadow DOM would scope them out.
  protected createRenderRoot() {
    return this;
  }

  render() {
    return html`<div class="rounded-lg border bg-base-100 p-4">…</div>`;
  }
}
```

Two things to get right:

- **`createRenderRoot() { return this; }`** — renders into the light DOM.
  Without it, Shadow DOM isolates the element from Tailwind and every class is
  inert.
- **Register it in `worker/components/main.ts`** with a bare
  `import "./ui/ThingPicker";`, or the custom element is never defined and the
  tag renders as nothing. For heavier, page-specific elements, use the lazy
  `import()` pattern at the bottom of that file.

Attributes are strings; declare `{ type: Number }` or `{ type: Boolean }` to
coerce, and use `attribute: "selected-id"` for hyphenated names.

### Light DOM or Shadow DOM

Two modes, chosen per element:

- **Light DOM (the default here).** A stateful island that is part of the
  page: `createRenderRoot() { return this; }`, styled with Tailwind theme
  classes like any view. Every element in `worker/components/` does this.
- **Shadow DOM.** A self-contained widget whose insides must not leak or be
  restyled by the page (an embeddable player, a chart). Tailwind classes do
  not reach inside it, so style it with `static styles` that read the theme's
  custom properties, which inherit through the shadow boundary, and expose
  the parts a page may restyle with `part`:

```ts
import { LitElement, css, html } from "lit";
import { customElement } from "lit/decorators.js";

@customElement("level-meter")
export class LevelMeter extends LitElement {
  static styles = css`
    :host { display: block; color: var(--color-base-content); }
    [part="bar"] {
      block-size: 0.5rem;
      border-radius: var(--radius-field);
      background: var(--color-primary);
      transition: inline-size 200ms ease-out; /* a named property, never all */
    }
    @media (prefers-reduced-motion: reduce) { [part="bar"] { transition: none; } }
  `;
  render() {
    return html`<div part="bar"></div>`;
  }
}
```

A page restyles it from outside with `level-meter::part(bar) { … }` in
`worker/index.css`. Use theme variables (`--color-*`, `--radius-*`), never
hard-coded colours: they are what keeps light and dark working in there.

### GSAP

Animation that CSS cannot do (timelines, scrubbed scroll, pointer-following
with `gsap.quickTo()`) goes through `registerAnimation(selector, init)` in
`worker/components/lib/animations.ts`. It runs `init` inside a
`gsap.context()` scoped to each match, reverts it once HTMX swaps the
element out (an `hx-preserve` element keeps its context), starts new matches
after each swap, refreshes ScrollTrigger, clears ScrollTrigger's scroll
memory before a View Transition, and starts nothing under reduced motion.
GSAP is a lazy chunk, fetched only on a page with a match.

```ts
// worker/components/animations/hero.ts, imported from main.ts
import { registerAnimation } from "../lib/animations";

registerAnimation("[data-anim=hero]", (el, { gsap }) => {
  const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: "top 80%" } });
  tl.from("h1", { y: 16, opacity: 0 }).from("p", { y: 12, opacity: 0 }, "<0.1");
});
```

A light-DOM Lit island renders after the page's scan has run, so its
animated children are missed. Scan it once it has rendered, then leave the
rest to the manager:

```ts
import { scan } from "../lib/animations";

firstUpdated() {
  void scan(this);
}
```

Attach ScrollTrigger to the timeline, not to its tweens, and avoid `pin`
inside `#main-content`, which boosted navigations swap with a transition.
Plain scroll reveals stay on the CSS `data-reveal` system (`lib/motion.ts`).

Talking to the API: `worker/components/lib/utils.ts` exports `api`, a Hono RPC
client built from the `AppType` exported by `app.tsx`, so client calls are
typed against the real routes. It also exports `toast`, `redirectWithToast`,
`getFlashToast` and `getErrorMessage`. Use `getErrorMessage(res)` rather than
reading `res.json()` inline — it handles non-JSON error bodies.

## The layout shell

`worker/views/Layout.tsx` wraps every SSR response, via
`renderer.middleware.tsx`. It renders `<theme-provider>`, the `NavBar`,
`<main hx-boost:inherited="true" id="main-content">`, `<div id="modal-container">`,
`<app-toaster>` and the footer, and links the stylesheet and client bundle.

Match any navigation offset to the approved header. Keep bare and standalone
layouts free of offsets for absent navigation. A site-wide port replaces
the default presentation while preserving the shell behaviour below.

Anything the shell needs on every page — the signed-in user, branding, a global
count — is gathered once in `renderer.middleware.tsx` rather than threaded
through each route.

Nav links come from `menuConfig` in `worker/views/components/NavBar.tsx`, keyed
by role. A user sees the union of their roles' lists, de-duplicated by href.
**A new page with no `menuConfig` entry is unreachable by clicking**, which
usually reads as "the feature didn't work".

Below `lg` the nav collapses into the ☰ menu. **Anything you hide on a phone
(`hidden md:block`, `hidden lg:flex`) must be reachable another way**, usually
because the ☰ menu already lists it; otherwise phone users simply lose it.

**Dialogs.** Use a native `<dialog>` opened with `showModal()`, as the cookie
preferences in `CookieConsent.tsx` do. It renders in the browser's top layer,
above the fixed header and any `z-*`, keeps focus inside and closes on Escape.
Pinned to the bottom at full width on small screens, it doubles as a phone
bottom sheet. When the form inside fails validation and the page re-renders
with its errors, render a one-line script after the dialog so it opens again:
`<script dangerouslySetInnerHTML={{ __html: 'document.getElementById("new-note").showModal()' }} />`.
Use a fixed id there, never anything a user typed.

**Motion.** The head carries `MOTION_SCRIPT` (`worker/lib/motion.ts`), which
decides before the first paint whether this visit gets motion, and the
client bundle imports `worker/components/lib/motion.ts`, which plays scroll
reveals and cross-fades boosted navigations. A page opts in with classes
(`styling.md`, "Motion"), not script.

Page titles: `c.render(view, { title: "Things" })` or the `title` argument to
`htmxResponse` — the layout appends the app name.

## SEO

For public pages, metadata and indexability use seo.md (Every public page
through Traps). See worker/lib/seo.ts PageMeta for optional image and type.

## Formatting

`worker/views/lib/utils.ts`:

- `formatCents(cents, locale, currency)` — money is stored as integer cents;
  `dollarsToCents(value)` converts back at the edge. Never do float arithmetic
  on money.
- `formatDateShort(date, locale)`, `formatDateCompact(date, locale)`
- `capitalize(str)`
- `StatusBadge(status, styles, iconName?)` — pass a status→classes map using
  theme tokens, with a `default` key for unknown statuses.

Pass `locale` and `currency` from `c.var.app` so a site configured for another
region formats correctly.

## The build

Two Vite passes from one config:

- `vite build --mode client` → `dist/client/static/client.js` + `main.css`,
  with `public/` copied alongside. Served by the `ASSETS` binding.
- `vite build` → the worker bundle from `worker/index.ts`.

In dev, the stylesheet and client entry are loaded from source; in production
from `/static/`. `Layout.tsx` switches on `import.meta.env.PROD` — which is why
a new client file must be reachable from `main.ts` to be bundled at all. Reachable
means a top-level import, or an entry in its `ISLANDS` map for components only
a few pages render; those become hashed chunks under `/static/chunks/`, loaded
when their tag appears.
