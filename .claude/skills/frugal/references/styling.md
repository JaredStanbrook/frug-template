# Styling: the theme system

Everything visual comes from semantic tokens in `worker/index.css`. This file
explains what each token means, how the light/dark mechanism works, and how to
extend it without breaking a mode.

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
- [Pitfalls](#pitfalls)

## How it fits together

Three layers in `worker/index.css`:

```css
:root { --primary: oklch(0.55 0.16 250); ... }   /* light values  */
.dark { --primary: oklch(0.70 0.14 250); ... }   /* dark values   */

@theme inline {
  --color-primary: var(--primary);               /* → bg-primary, text-primary */
}
```

`@theme inline` is what turns a variable into a Tailwind utility. A token
defined in `:root` and `.dark` but missing from `@theme inline` generates no
class; one in `@theme inline` but missing from `.dark` keeps its light value in
dark mode. Both failures are silent, which is why the three blocks must be
edited together.

`<theme-provider>` (in `worker/components/ui/ThemeProvider.ts`, rendered at the
top of `Layout.tsx`) reads `localStorage["vite-ui-theme"]` and applies `.dark`
to `<html>` before first paint, so there is no flash. The switch in the
footer (`ThemeSwitch.ts`, rendered by `Layout.tsx`) offers light, dark and
system as three buttons; the pressed one carries `aria-pressed`.

Tailwind's `dark:` variant follows that class (`@custom-variant dark` in
`index.css`), not only the operating system's setting. Tokens are still the
first choice; reach for `dark:` only where a token cannot say it.

Colours are `oklch()` — perceptually uniform, so a lightness change reads as
the same visual step across hues. Keep new values in `oklch` for consistency.

## The tokens

Each is a pair: a surface and the foreground meant to sit on it. Using a
matched pair guarantees contrast in both modes.

| Token pair                               | Meaning                                             |
| ---------------------------------------- | --------------------------------------------------- |
| `background` / `foreground`              | The page itself and its default text                |
| `card` / `card-foreground`               | Raised surfaces: panels, list containers, tiles     |
| `popover` / `popover-foreground`         | Floating surfaces: dropdowns, menus, tooltips       |
| `primary` / `primary-foreground`         | The main action. One per view, ideally              |
| `secondary` / `secondary-foreground`     | A less prominent action                             |
| `muted` / `muted-foreground`             | Subtle fills, and de-emphasised or helper text      |
| `accent` / `accent-foreground`           | Hover and active states on interactive rows         |
| `destructive` / `destructive-foreground` | Delete, error, irreversible actions                 |
| `sidebar*`                               | A parallel set for sidebar chrome, if you build one |

Standalone tokens: `line` (dividers, outlines; it is what the `border`
utility draws in, as `border-border`), `input` (form control borders), `ring`
(focus rings), `chart-1` … `chart-5` (categorical series).

The divider token is `--line`, not `--border`, because daisyUI (see "daisyUI
components" below) uses `--border` for the border _width_. The utilities
are unchanged: `border` and `border-border` still draw in the theme's line
colour, through `--color-border: var(--line)`.

## Choosing a token

Ask what the element _is_, not what colour it should be:

- Sits directly on the page → `bg-background`
- A raised panel holding content → `bg-card`
- Floats above everything → `bg-popover`
- A quiet fill inside a card → `bg-muted`
- Only appears on hover → `hover:bg-accent`

For text, the default is `text-foreground`; drop to `text-muted-foreground` for
anything secondary. On a coloured surface, always use its paired foreground —
`bg-primary text-primary-foreground`, never `bg-primary text-white`, because
in a light theme the primary may itself be light.

Opacity modifiers stay theme-correct and are the idiomatic way to get a tint:

```html
<div class="bg-primary/10 text-primary border border-primary/20">…</div>
```

## Non-colour tokens

- **Radius** — `--radius: 0.25rem` drives `rounded-sm` (0), `rounded-md`
  (2px), `rounded-lg` (4px), `rounded-xl` (8px), `rounded-2xl` (12px): drawn
  corners, square and just softened. `rounded-md` is the house default for
  buttons and inputs; `rounded-lg`/`rounded-xl` for cards and panels;
  `rounded-full` for avatars and pills. Change `--radius` alone to make the
  whole app rounder or sharper.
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
  cobalt (`--primary`) for the action, links, focus and the parts of a
  diagram that matter. Everything else is ink, `--line` lines and
  `--muted` fills, so the cobalt is never competing. `chart-2` (signal
  orange) marks things inside graphics only, such as the guarded lines in
  the home page's code; it is never text.
  - `ruler` is the theme's one ornament: a rule with tick marks every 0.5rem
    and a longer one every 4rem, drawn in `--line` and `--input`. It sits
    under the header, above the footer and between the home page's bands.
    Give it a height (`h-2`); it is page chrome, not something to put on
    every card.
  - `BrandMark()` (`worker/views/components/BrandMark.ts`) is the mark in the
    header and footer: an F cut out of a `--primary` square, in
    `currentColor`. `public/favicon.svg` is the same drawing with fixed
    colours. A site replaces both with its own logo.
  - Section components for marketing pages live in
    `worker/views/components/sections/`, copied from `examples/`. The home
    page is built from them; see that folder's README.
- **`text-tiny`** — 0.625rem, for dense metadata.

## Restyling the app

Change the values in `worker/index.css`. Because every component reads tokens,
editing `--primary` in both `:root` and `.dark` restyles every button, link,
badge and focus ring at once.

A brand-colour change is usually just:

```css
:root {
  --primary: oklch(0.55 0.16 250);
  --primary-foreground: oklch(0.98 0 0);
}
.dark {
  --primary: oklch(0.7 0.14 250);
  --primary-foreground: oklch(0.2 0 0);
}
```

Dark-mode values are not the light ones inverted. A saturated colour that reads
well on white is usually too dark on a dark background — raise lightness and
lower chroma a little. Check that the paired foreground still contrasts.

Resist per-component overrides. The moment a component hardcodes a colour, the
next theme change silently skips it.

## Adding a token

Only when a genuinely new semantic role appears — a `warning` state, say, that
`destructive` and `muted` do not cover. Add it in all three places:

```css
:root {
  --warning: oklch(0.75 0.15 85);
  --warning-foreground: oklch(0.25 0.02 85);
}
.dark {
  --warning: oklch(0.7 0.14 85);
  --warning-foreground: oklch(0.15 0.01 85);
}
@theme inline {
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
}
```

Then `bg-warning text-warning-foreground` works in both modes.

## Adding a theme

Themes beyond light/dark are class-based. Three files must agree or the toggle
desynchronises:

1. `worker/index.css` — a class block alongside `.dark`, e.g. `.dusk { … }`,
   redefining **every** token `:root` defines. A missing one falls back to the
   light value.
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
2. Point the semantic tokens at its variables, in `:root` and `.dark`:
   `--background: var(--ground);`, `--primary: var(--lagoon);`. Use
   `color-mix()` where the design has no exact match. The views keep using
   `bg-background`, `text-primary` and the rest, so nothing else changes.
   **If the export defines `--border`** (shadcn-style exports do), it
   overrides daisyUI's border width, and every `d-` component's border
   breaks. Point `--line` at the colour underneath it, its primitive
   (`--line: var(--gray-200);`) or its value. Then restate daisyUI's width
   straight after the import: `:root { --border: 1px; }`.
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
`--background` shows as the export's colour in light and dark. Never edit the
imported files by hand: change them in the tool and export again.

## Component patterns

Copy these rather than inventing variants — they are what the existing UI uses.

**Card**

```html
<div class="rounded-2xl border bg-card text-card-foreground shadow-sm p-6">…</div>
```

**Primary / secondary / destructive buttons**

```html
<!-- primary -->
<button
  class="inline-flex items-center justify-center rounded-lg bg-primary px-4 h-11 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
  Save
</button>

<!-- secondary / outline -->
<button
  class="inline-flex items-center justify-center rounded-lg border border-input px-4 h-11 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors">
  Cancel
</button>

<!-- destructive -->
<button
  class="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm text-destructive hover:bg-destructive/10 transition-colors">
  Delete
</button>
```

**Input**

```html
<input
  class="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
/>
```

**Table** — always inside an `overflow-auto` wrapper so wide content scrolls
instead of breaking the page:

```html
<div class="rounded-2xl border bg-card shadow-sm overflow-hidden">
  <div class="relative w-full overflow-auto">
    <table class="w-full caption-bottom text-sm">
      <thead class="[&_tr]:border-b bg-muted/40">
        …
      </thead>
      <tbody class="[&_tr:last-child]:border-0 bg-card">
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

daisyUI 5 is installed as a Tailwind plugin (`@plugin "daisyui"` in
`worker/index.css`) for components adapted from its docs. Its classes carry
a `d-` prefix: `d-btn d-btn-primary`, `d-card`, `d-badge`, `d-alert`,
`d-modal`, `d-tabs`. Without the prefix, every `input`, `menu` or `table` in
the source would build that component into the stylesheet whether a page
used it or not.

One daisyUI theme, `frugal`, maps daisyUI's colour names onto the tokens,
so its components take the brand and flip with `.dark`:

| daisyUI | Token |
| --- | --- |
| `base-100` / `base-200` / `base-300` | `card` / `muted` / `line` |
| `base-content` | `foreground` |
| `primary`, `secondary`, `accent` (and `-content`) | the same names (`-foreground`) |
| `neutral` / `neutral-content` | `foreground` / `background` (an ink button) |
| `info` | `primary` |
| `success`, `warning`, `error` | `success`, `warning`, `destructive` |

Radii all follow `--radius`. A field (`d-btn`, `d-input`, `d-select`) is
44px tall by default. `--depth: 0` keeps daisyUI's raised look off.

- **When to use it.** For a component adapted from daisyUI, or one the
  template has no pattern for (`d-toggle`, `d-steps`, `d-timeline`,
  `d-rating`, `d-range`). The patterns above stay the default for the
  template's own UI. Both read the same tokens, so they sit together fine.
- **Colour utilities.** daisyUI adds unprefixed colour names (`bg-base-100`,
  `text-base-content`, `text-primary-content`). They work, but write the
  template's names (`bg-card`, `text-foreground`,
  `text-primary-foreground`) so a page reads one vocabulary.
- **Sizes.** `d-btn-sm`, `d-btn-xs`, `d-input-sm` and the like are below the
  44px target. Keep them off anything a thumb has to hit.
- **Inactive tabs.** daisyUI draws an inactive `d-tab` in half-strength text,
  which fails AA in light mode. Add `text-muted-foreground` to the inactive
  ones.
- **One theme system.** Never add daisyUI's built-in themes, `data-theme` or
  a `theme-controller`. Light and dark come from `.dark` and the tokens, and
  the conventions test fails on either attribute and on an unprefixed daisyUI
  class.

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
- **`text-white` on a coloured surface.** Use the paired `*-foreground`.
- **Shadow-only separation.** Add `border` too, or the edge vanishes in dark.
- **A new token in `:root` but not `.dark`.** Silently keeps its light value.
- **Arbitrary values** like `bg-[#f5f5f5]` — they defeat the whole system.
  `bg-muted` almost always covers it.
- **Long content without `truncate` or `line-clamp-*`.** Emails and titles in
  flex rows will blow out the layout; the existing components use `truncate`
  plus `min-w-0` on the flex child.
- **An input in a grid or flex row overlapping its neighbour.** Grid and flex
  items default to `min-width: auto`, so a control's own minimum width beats
  `w-full`. Give the input `min-w-0`, and its wrapper too when that is a
  `<fieldset>` (fieldsets default to `min-inline-size: min-content`).
- **Dense forms under the frosted header.** The fixed header in `NavBar.tsx`
  is translucent with `backdrop-blur`, so inputs scrolling under it show
  through. On a page that is mostly form, a solid `bg-background` header
  reads better.
