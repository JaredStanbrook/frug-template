# Styling: the theme system

Everything visual comes from theme variables in `worker/index.css`, named
the way daisyUI names them (`--color-base-100`, `--color-primary`,
`--radius-field`). This file explains what each one means, how the light/dark
mechanism works, and how to extend it without breaking a mode.

## Contents

- [How it fits together](#how-it-fits-together)
- [The tokens](#the-tokens)
- [Choosing a token](#choosing-a-token)
- [Non-colour tokens](#non-colour-tokens)
- [Restyling the app](#restyling-the-app)
- [Adding a token](#adding-a-token)
- [Adding a theme](#adding-a-theme)
- [Bringing in a design-tool export](#bringing-in-a-design-tool-export)
- [Component patterns](#component-patterns)
- [daisyUI components](#daisyui-components)
- [Motion](#motion)
- [Pitfalls](#pitfalls)

## How it fits together

One block of variables per mode in `worker/index.css`:

```css
:root { --color-primary: oklch(0.48 0.25 266); ... }   /* light values */
.dark { --color-primary: oklch(0.64 0.19 266); ... }   /* dark values  */
```

These are daisyUI's theme variables, and daisyUI (installed as a Tailwind
plugin) turns each colour into Tailwind classes: `bg-primary`,
`text-primary-content`, `border-base-300`, `bg-base-100/80`. Its components
(`d-btn`, `d-card`, `d-modal`) read the same variables. There is no mapping
layer: change a value once and both follow it. A variable left out of
`.dark` keeps its light value in dark mode, silently, so
`tests/conventions.test.ts` checks every daisyUI colour is in both blocks.

`<theme-provider>` (in `worker/components/ui/ThemeProvider.ts`, rendered at the
top of `Layout.tsx`) reads `localStorage["vite-ui-theme"]` and applies `.dark`
to `<html>` before first paint, so there is no flash. The switch in the
footer (`ThemeSwitch.ts`, rendered by `Footer.ts`) offers light, dark and
system as three buttons; the pressed one carries `aria-pressed`.

Tailwind's `dark:` variant follows that class (`@custom-variant dark` in
`index.css`), not only the operating system's setting. Theme colours are still
the first choice; reach for `dark:` only where a colour cannot say it.

Colours are `oklch()`, perceptually uniform, so a lightness change reads as
the same visual step across hues. Keep new values in `oklch` for consistency.

## The tokens

Each colour is a pair: a surface and the `-content` colour meant to sit on it.
Using a matched pair guarantees contrast in both modes.

| Pair | Meaning |
| --- | --- |
| `base-100` | Raised surfaces: cards, panels, menus, dialogs |
| `base-200` | The page itself, and fields on it |
| `base-300` | Quiet fills, and the hover on interactive rows |
| `base-content` | Text on any base surface |
| `primary` / `primary-content` | The main action, links and focus. One action per view, ideally |
| `secondary` / `secondary-content` | A quieter action or a chip (here a cobalt wash) |
| `accent` / `accent-content` | A mark that is neither the action nor ink (here signal orange) |
| `neutral` / `neutral-content` | An ink-coloured surface: a dark button, a banner |
| `info`, `success`, `warning`, `error` (and `-content`) | Status. `error` is delete and irreversible actions too |

daisyUI's base surfaces run from 100 to 300 as they recede. Here that is
card, page, fill: white, paper and a quiet grey in light; in dark the card
is lifted above the blue-black page.

Three strengths of the text colour stand in for colours daisyUI has no name
for, so they follow whatever surface they sit on:

- `text-base-content/70`: secondary and helper text (7.1:1 on paper);
- `border-base-content/50`: a form field's edge (3.6:1, over the 3:1 an
  edge needs);
- the ink at 12%: hairlines and dividers. It is the default colour of
  `border` (a base rule in `index.css`), so a border needs no colour class.

`chart-1` … `chart-5` are the one set outside daisyUI: categorical colours
for charts and drawings, registered with `@theme inline reference` so they
follow `.dark` too.

`--border` is daisyUI's border _width_ (1px), not a colour.

## Choosing a token

Ask what the element _is_, not what colour it should be:

- Sits directly on the page → `bg-base-200`
- A raised panel holding content → `bg-base-100`
- Floats above everything → `bg-base-100`
- A quiet fill inside a card → `bg-base-300`
- Only appears on hover → `hover:bg-base-300`

For text, the default is `text-base-content`; drop to `text-base-content/70` for
anything secondary. On a coloured surface, always use its paired `-content` colour:
`bg-primary text-primary-content`, never `bg-primary text-white`, because
in a light theme the primary may itself be light.

Opacity modifiers stay theme-correct and are the idiomatic way to get a tint:

```html
<div class="bg-primary/10 text-primary border border-primary/20">…</div>
```

## Non-colour tokens

- **Radius** — `--radius-field: 0.25rem` drives `rounded-sm` (0),
  `rounded-md` (2px), `rounded-lg` (4px), `rounded-xl` (8px), `rounded-2xl`
  (12px): drawn corners, square and just softened. `rounded-md` is the house
  default for buttons and inputs; `rounded-lg`/`rounded-xl` for cards and
  panels; `rounded-full` for avatars and pills. Change `--radius-field` to
  make the whole app rounder or sharper, and daisyUI's `--radius-box` (its
  cards and dialogs) and `--radius-selector` (checkboxes, badges) with it.
- **Fonts** — one variable face, Archivo (weights 100–900, widths 62–125%),
  for both `font-sans` (body) and `font-display`. Every `h1` and anything with
  `font-display` gets the display cut from a base rule: `font-stretch: 72%`
  and weight 800, condensed and heavy like the lettering on a drawing's title
  block. `font-serif` and `font-mono` are system stacks; mono carries labels,
  step numbers and code. The face is self-hosted woff2 in `public/fonts/`,
  declared with `@font-face` in `index.css` and cached for a year by
  `public/_headers`, so a changed font needs a new file name. Numbers are
  tabular everywhere (`font-variant-numeric` on `body`).
- **Shadows** — `shadow-2xs` … `shadow-2xl` are short, faint and tinted with
  `--shadow-ink`, a token with its own light and dark value. Cards use
  `shadow-sm`; floating surfaces `shadow-md`. Always pair a shadow with a
  `border`: in dark mode the ink is close to the page and the border is what
  keeps the edge.
- **The theme, "Ink and cobalt"** — near-black ink on white, and one saturated
  cobalt (`primary`) for the action, links, focus and the parts of a
  diagram that matter. Everything else is ink, ink hairlines and `base-300`
  fills, so the cobalt is never competing. `chart-2` and `accent` (signal
  orange) mark things inside graphics only, such as the guarded lines in
  the home page's code; they are never text.
  - `ruler` is the theme's one ornament: a rule with tick marks every 0.5rem
    and a longer one every 4rem, drawn at hairline and field-edge strength. It sits
    under the header, above the footer and between the home page's bands.
    Give it a height (`h-2`); it is page chrome, not something to put on
    every card.
  - `BrandMark()` (`worker/views/components/BrandMark.ts`) is the mark in the
    header and footer: an F cut out of a `primary` square, in
    `currentColor`. `public/favicon.svg` is the same drawing with fixed
    colours. A site replaces both with its own logo.
  - Section components for marketing pages go in
    `worker/views/components/sections/`, ported from the `/design` sandbox
    or adapted from component libraries with `npm run find`
    (`references/discovery.md`). The starter ships none.
- **`text-tiny`** — 0.625rem, for dense metadata.

## Restyling the app

Change the values in `worker/index.css`. Because every component reads the
theme variables, editing `--color-primary` in both `:root` and `.dark`
restyles every button, link, badge and focus ring at once, daisyUI's included.

A brand-colour change is usually just:

```css
:root {
  --color-primary: oklch(0.55 0.16 250);
  --color-primary-content: oklch(0.98 0 0);
}
.dark {
  --color-primary: oklch(0.7 0.14 250);
  --color-primary-content: oklch(0.2 0 0);
}
```

A whole new palette can start in daisyUI's theme generator
(daisyui.com/theme-generator): make a light theme and a dark one, and copy
each one's `--color-*`, `--radius-*` and `--size-*` values into `:root` and
`.dark`. Leave out its `name`, `default` and `prefersdark` lines, and keep
`--border: 1px` and `--depth: 0` unless the brand wants daisyUI's raised look.

Dark-mode values are not the light ones inverted. A saturated colour that reads
well on white is usually too dark on a dark background — raise lightness and
lower chroma a little. Check that the paired `-content` colour still contrasts.

Resist per-component overrides. The moment a component hardcodes a colour, the
next theme change silently skips it.

## Adding a token

Rarely needed: daisyUI's set covers actions, surfaces and status. When a
genuinely new role appears (a `highlight` for search matches, say), add it to
both blocks, then register it as `chart-*` is registered:

```css
:root {
  --color-highlight: oklch(0.92 0.12 95);
}
.dark {
  --color-highlight: oklch(0.45 0.1 95);
}
@theme inline reference {
  --color-highlight: var(--color-highlight);
}
```

Then `bg-highlight` works in both modes. `reference` keeps Tailwind from
writing its own value for the variable, so the blocks above stay the only
source.

## Adding a theme

Themes beyond light/dark are class-based. Three files must agree or the toggle
desynchronises:

1. `worker/index.css` — a class block alongside `.dark`, e.g. `.dusk { … }`,
   redefining **every** colour `:root` defines. A missing one falls back to
   the light value.
2. `worker/views/components/ThemeSwitch.ts` — add an entry to `CHOICES` (its
   button) and the name to the `THEMES` array in the inline script.
3. `worker/components/ui/ThemeProvider.ts` — add it to the `Theme` union and to
   the `classList.remove(...)` call, or switching away leaves the class behind.

## Bringing in a design-tool export

A design canvas can hand over a bundle: tokens (`tokens.css`, often with a
`tokens.json` explaining each one), component CSS and boards. Keep it in
`design/` as it came, and wire it in without rewriting it, so the next export
drops straight in:

1. Import its tokens unchanged at the top of `worker/index.css`:
   `@import "../design/<bundle>/tokens.css" layer(base);`.
2. Point the theme variables at its variables, in `:root` and `.dark`:
   `--color-base-200: var(--ground);`, `--color-primary: var(--lagoon);`.
   Use `color-mix()` where the design has no exact match. The views keep
   using `bg-base-200`, `text-primary` and the rest, so nothing else changes.
   **If the export defines `--border`** (shadcn-style exports do, as a
   colour), it overrides daisyUI's border width, and every `d-` component's
   border breaks. Restate the width straight after the import:
   `:root { --border: 1px; }`.
3. If its dark theme switches on an attribute (`[data-theme="dark"]`) rather
   than `.dark`, set that attribute alongside the class in the theme script
   (`ThemeSwitch.ts` and the early theme script in `Layout.tsx`).
4. Strip anything that breaks the template's rules on the way in: a Google
   Fonts `@import` (self-host the faces instead), hard-coded colours in
   component CSS.
5. Read the boards as layout specs for the matching recipe in
   `patterns.md`, and copy any rule the bundle states ("this colour never
   carries text") into Rules in `design/brand.md`.

Then `npm run brand` picks the result up in the generated block: it reads
the imported `tokens.css` too and follows each `var()` to its value, so
`--color-base-200` shows as the export's colour in light and dark. Never edit the
imported files by hand: change them in the tool and export again.

## Component patterns

Copy these rather than inventing variants — they are what the existing UI uses.

**Card**

```html
<div class="rounded-2xl border bg-base-100 text-base-content shadow-sm p-6">…</div>
```

**Primary / secondary / destructive buttons**

```html
<!-- primary -->
<button
  class="inline-flex items-center justify-center rounded-lg bg-primary px-4 h-11 text-sm font-medium text-primary-content hover:bg-primary/90 transition-colors">
  Save
</button>

<!-- secondary / outline -->
<button
  class="inline-flex items-center justify-center rounded-lg border border-base-content/50 px-4 h-11 text-sm font-medium hover:bg-base-300 hover:text-base-content transition-colors">
  Cancel
</button>

<!-- destructive -->
<button
  class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm text-error hover:bg-error/10 transition-colors">
  Delete
</button>
```

**Input**

```html
<input
  class="flex h-11 w-full rounded-lg border border-base-content/50 bg-base-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
/>
```

**Table** — always inside an `overflow-auto` wrapper so wide content scrolls
instead of breaking the page:

```html
<div class="rounded-2xl border bg-base-100 shadow-sm overflow-hidden">
  <div class="relative w-full overflow-auto">
    <table class="w-full caption-bottom text-sm">
      <thead class="[&_tr]:border-b bg-base-300/40">
        …
      </thead>
      <tbody class="[&_tr:last-child]:border-0 bg-base-100">
        …
      </tbody>
    </table>
  </div>
</div>
```

**Page container** — `pt-20` clears the fixed header:

```html
<div class="max-w-4xl mx-auto space-y-8 p-8 pt-20 animate-in fade-in duration-500"></div>
```

**Badge** — `StatusBadge(status, styles, icon)` in `worker/views/lib/utils.ts`
takes a status→classes map. Give it token-based classes, and a `default` key
for unknown statuses.

**Icons** — Lucide, as `<i data-lucide="pencil" class="h-4 w-4"></i>`. They are
replaced on load and after every HTMX swap by the handler in `main.ts`. Size
them with `h-*`/`w-*`; they inherit `currentColor`, so colour the parent.

Only icons registered in `worker/components/lib/icons.ts` render — the bundle
ships ~30 rather than Lucide's full set. Add the import there when you use a
new one; `npm run test` fails with the name and the import if you forget.

## daisyUI components

daisyUI's components are available alongside the patterns above, with a
`d-` prefix: `d-btn d-btn-primary`, `d-card`, `d-badge`, `d-alert`,
`d-modal`, `d-tabs`. Without the prefix, every `input`, `menu` or `table` in
the source would build that component into the stylesheet whether a page
used it or not. Its colour classes (`bg-base-100`) take no prefix.

They read the theme variables above, so they take the brand and flip with
`.dark`. A field (`d-btn`, `d-input`, `d-select`) is 44px tall by default
(`--size-field`), and `--depth: 0` keeps daisyUI's raised look off.

- **When to use it.** For a component adapted from daisyUI, or one the
  template has no pattern for (`d-toggle`, `d-steps`, `d-timeline`,
  `d-rating`, `d-range`). The patterns above stay the default for the
  template's own UI. Both read the same variables, so they sit together fine.
- **Sizes.** `d-btn-sm`, `d-btn-xs`, `d-input-sm` and the like are below the
  44px target. Keep them off anything a thumb has to hit.
- **A component's own variables take the prefix too.** daisyUI's docs say
  `--menu-active-bg`; here it is `--d-menu-active-bg`, so
  `[--d-menu-active-bg:var(--color-base-300)]` on a `d-menu` changes its
  current-page fill. The unprefixed name sets nothing, without an error.
  The theme variables (`--color-*`, `--radius-*`, `--size-*`, `--border`,
  `--depth`, `--noise`) keep their names.
- **Inactive tabs.** daisyUI draws an inactive `d-tab` in half-strength text,
  which fails AA in light mode. Add `text-base-content/70` to the inactive
  ones.
- **One theme system.** Never add daisyUI's built-in themes, `data-theme` or
  a `theme-controller`. Light and dark come from `.dark` and the variables in
  `index.css`, and the conventions test fails on either attribute and on an
  unprefixed daisyUI class.

## Motion

Motion is CSS in `worker/index.css` ("Motion"): a few tokens, then utilities
a page uses as classes. `worker/components/lib/motion.ts` only decides when a
scroll reveal plays. Nothing to register: add the classes and it works on any
page, after any HTMX swap.

The rules it keeps, and a new effect should too:

- **Every effect has a job:** showing order (a walkthrough's steps), showing
  that something worked (Copied, a deploy's last line), answering the
  pointer. Things enter once and settle. No loops, no bouncing, no parallax;
  the terminal caret blinks four times and then holds, because anything that
  blinks for longer than five seconds needs a way to stop it.
- **Only opacity, translate, scale and clip-path move.** They never shift
  the layout. The one height animation is the FAQ's `<details>`.
- **Hidden only under `html[data-motion]`.** `MOTION_SCRIPT`
  (`worker/lib/motion.ts`) sets it before the first paint, and only for
  visitors who have not asked for reduced motion; it comes off again if the
  client script has not started within three seconds. So reduced motion, no
  script and `npm run shots` (which runs with reduced motion) see the page
  settled. **Never write `opacity-0` to make something animate in**: those
  visitors would never see it. Use `reveal` or `enter`.
- **Feedback is Tailwind:** `transition duration-200 ease-in-out` for colour,
  and movement behind `motion-safe:` (`motion-safe:active:translate-y-px`,
  `motion-safe:group-hover:translate-x-0.5`).

| Token                | Value                        | For                           |
| -------------------- | ---------------------------- | ----------------------------- |
| `--motion-fast`      | 160ms                        | hover feedback                |
| `--motion-press`     | 200ms                        | buttons                       |
| `--motion-reveal`    | 560ms                        | content entering              |
| `--motion-draw`      | 720ms                        | a line or an icon drawing     |
| `--motion-stagger`   | 70ms (50ms on a phone)       | between items in turn         |
| `--motion-accordion` | 300ms                        | an answer opening             |
| `--motion-page`      | 220ms                        | page to page                  |
| `--motion-type`      | 28ms                         | one typed character           |
| `--motion-rise`      | 12px (8px on a phone)        | how far entering content goes |
| `ease-enter`         | `cubic-bezier(0.16, 1, 0.3, 1)` | anything entering          |

| Hook                   | Does                                                                 |
| ---------------------- | -------------------------------------------------------------------- |
| `data-reveal`          | Watched; gets `data-revealed` once it scrolls into view              |
| `reveal`               | Fades and rises when its `data-reveal` (itself or an ancestor) plays  |
| `stagger`              | The same for each of its children, in turn                           |
| `draw-y`, `draw-x`     | A line draws down, or wipes across (a ruler)                         |
| `draw-icon`            | An icon's strokes draw; render it with `<Icon pathLength={1}>`        |
| `type-in`, `wipe-in`   | Text types itself (`--chars` is its length), or is written in one go |
| `caret`                | A terminal's block caret                                             |
| `settle`               | A cobalt wash that fades from a line that just finished              |
| `enter`                | Rises in as the page loads, no observer (a hero)                     |
| `accordion`            | A `<details>` opens and closes smoothly                              |

Order comes from `--i` (a position, times `--motion-stagger`) plus `--d` (a
time), set inline because an interpolated class is never built:

```tsx
<h2 data-reveal class="reveal">Questions</h2>
<ul data-reveal class="stagger grid gap-6">
  {items.map((item) => <li>{item.title}</li>)}
</ul>
<p class="reveal" style="--i: 2">Arrives two beats after its revealed parent.</p>
```

The 2.x landing page's sections used every one of these together; they are
archived in `docs/reference-archive/home/` (do not read it while designing).
For timelines, scrubbed scroll and pointer-following, use GSAP through
`registerAnimation()` (`worker/components/lib/animations.ts`), never a bare
`gsap.to()` that HTMX will orphan. Boosted links between pages cross-fade (the
View Transitions API, where the browser has it); a fragment swap, a form's
errors and everything under reduced motion change at once.

To watch it, open the page in a browser: `npm run shots` sees only the
settled page, by design. To check nothing is lost without it, turn on
reduced motion (DevTools, Rendering) and reload: every word should be there.

## Pitfalls

- **Never build a class name by interpolation.** Tailwind scans source text
  for complete class names, so `bg-chart-${n}` is never generated and the
  colour silently goes missing. Map to full strings instead:

  ```ts
  const ACCENTS = { "1": "bg-chart-1", "2": "bg-chart-2" } as const;
  ```

  After adding classes that only appear in one place, it is worth confirming
  they made it: `grep -c "\.bg-chart-1" dist/client/static/main.css`.
- **Native form controls need `color-scheme`.** `:root` sets
  `color-scheme: light` and `.dark` sets `dark`, which is what makes
  checkboxes, radios, scrollbars and date pickers render in the right scheme.
  A new theme class must set it too, or its checkboxes stay light.

- **Testing one mode only.** Toggle the theme before calling it done; this is
  where hardcoded colours surface.
- **`text-white` on a coloured surface.** Use the paired `*-content`.
- **Shadow-only separation.** Add `border` too, or the edge vanishes in dark.
- **A new colour in `:root` but not `.dark`.** Silently keeps its light value.
- **Arbitrary values** like `bg-[#f5f5f5]` — they defeat the whole system.
  `bg-base-300` almost always covers it.
- **Class names from shadcn/ui** (`bg-card`, `text-muted-foreground`,
  `border-input`) build no CSS here, so the element loses its colour without
  an error. `npx tsx scripts/migrate/daisyui-names.ts` rewrites them, and the
  conventions test fails on any it would still change.
- **Long content without `truncate` or `line-clamp-*`.** Emails and titles in
  flex rows will blow out the layout; the existing components use `truncate`
  plus `min-w-0` on the flex child.
- **An input in a grid or flex row overlapping its neighbour.** Grid and flex
  items default to `min-width: auto`, so a control's own minimum width beats
  `w-full`. Give the input `min-w-0`, and its wrapper too when that is a
  `<fieldset>` (fieldsets default to `min-inline-size: min-content`).
- **A `@keyframes` name that is already taken.** tw-animate-css defines
  `enter`, `exit`, `caret-blink` and the accordion ones, and daisyUI has its
  own; a second rule of the same name silently replaces the first, so an
  animation runs with someone else's frames and nothing errors. The template's
  are named `motion-*`.
- **Dense forms under the frosted header.** The fixed header in `NavBar.tsx`
  is translucent with `backdrop-blur`, so inputs scrolling under it show
  through. On a page that is mostly form, a solid `bg-base-200` header
  reads better.
