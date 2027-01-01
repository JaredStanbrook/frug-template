# Examples

Five whole sites built from one set of components, to start new sites from.
Each follows the layout of a real company's site in the same field as this
template (AI developer tools and the platforms around them), under a made-up
brand with original copy.

Run `npm run dev` and open `/examples`. The pages exist only under the dev
server: `worker/core/app.tsx` mounts them when `import.meta.env.DEV` is true, so a
build leaves them out of the worker. A site that does not want them deletes
this folder and that one route. Tailwind still scans these files, so their
classes are in the stylesheet until then.

| Site                        | What it is                      | Layout after | Look                                                                             |
| --------------------------- | ------------------------------- | ------------ | -------------------------------------------------------------------------------- |
| [Kestrel](sites/kestrel/)   | An AI code editor               | cursor.com   | Warm paper, ink pill buttons, product windows on painted fields                  |
| [Halyard](sites/halyard/)   | Hosting for agents and apps     | vercel.com   | Black and white, wide headings, square buttons, product beside a customer result |
| [Millrace](sites/millrace/) | Coding agents run as a pipeline | warp.dev     | Framed and ruled, monospace headings, figures and diagrams                       |
| [Kiln](sites/kiln/)         | An app builder you talk to      | lovable.dev  | Warm white, a prompt box on an ember glow, pricing tiers, a dark footer          |
| [Basalt](sites/basalt/)     | A backend on a SQL database     | supabase.com | Cool white, one teal accent, two-tone headings, a bento of drawn products        |

## What was taken, and what was not

From each reference: the order of sections, the layout inside each, the
rhythm and density, and how things like the feature list work. Not: names,
logos, customer logos, screenshots, photos, colours or copy. The customers
are made-up `Wordmark`s, the product pictures are drawn in tokens, and every
sentence is new. Keep it that way when adding an example. The design loop's
rule (frugal skill, `references/design.md`) applies here too.

## Layout

```
examples/
  components/
    ui/            small parts used inside sections
    sections/      whole page sections, one folder per tag
      nav/ hero/ features/ stats/ testimonials/ pricing/ gallery/ blog/ faq/ cta/ footer/
  sites/
    <site>/
      page.tsx     the page: sections composed with this site's content
      mocks.tsx    this site's product pictures, drawn in tokens
      theme.ts     this site's token values, light and dark, and heading face
      README.md    the reference, what was taken, and the sections used
    index.ts       the list of sites (/examples reads it)
  routes.tsx       /examples and /examples/<site>
```

Section folders use the tags in the frugal skill's `references/patterns.md`,
the same ones `npm run ref -- --list <tag>` finds references by. So for a
pricing section, look in `sections/pricing/`, the pricing recipe and
`--list pricing` together.

## How one set of components makes five sites

Every component reads theme tokens only (`bg-base-200`, `text-primary`,
`border`), never colours. A site's `theme.ts` sets those tokens on its
`[data-example]` root (`ui/ExampleRoot.tsx`), for light and dark, and resets
the heading face (`h1` and `.font-display`). The same `FeatureCards` is
Kestrel's warm rounded cards, Millrace's cool square ones and Kiln's plain
link cards; the same `CardGallery` is Kiln's community apps and Basalt's
templates.

All five use the system font stack (`--font-sans`) at different widths and
weights; the template ships no font file. Millrace's headings use the system
monospace stack.

A site can add tokens of its own the same way: Kestrel's `--paint-*` fields,
Kiln's `--glow-*` (read by `ui/Glow`, falling back to the primary). For a band
that is always dark, like Kiln's footer, put a `.dark` box around a second
`data-example` scope of the same site.

## Components

### ui/

| Component                | Does                                                                           |
| ------------------------ | ------------------------------------------------------------------------------ |
| `button(variant, shape)` | Button classes: `primary`, `secondary`, `outline`, `ghost`; `pill` or `square` |
| `AppWindow`              | Desktop window chrome for a product picture. Hidden from screen readers        |
| `Terminal`               | Terminal lines: command, output, success, note                                 |
| `CopyCommand`            | A shell command with a Copy button (one shared listener)                       |
| `PromptBox`              | A chat product's input as a real form: labelled box, attach and send           |
| `Glow`                   | A soft glow of colour from `--glow-a/b/c`, fading out at the bottom            |
| `Check`                  | A tick for feature lists, drawn inline                                         |
| `Wordmark`               | A made-up customer mark: shape and name                                        |
| `ExampleRoot`            | A site's root: scopes its theme                                                |
| `themeCss`               | Builds a site's theme CSS from token maps                                      |

### sections/

| Tag          | Component         | Shape                                                           | Used by                   |
| ------------ | ----------------- | --------------------------------------------------------------- | ------------------------- |
| nav          | `Announcement`    | One-line news bar above the header, closable                    | Millrace                  |
| nav          | `Header`          | Brand, links, actions; phone menu in `<details>`                | all                       |
| hero         | `HeroStack`       | Words above, product below, full width                          | Kestrel, Millrace         |
| hero         | `HeroSplit`       | Huge headline, a mark, a list of ways in                        | Halyard                   |
| hero         | `HeroPrompt`      | Headline over the product's own input box on a glow             | Kiln                      |
| hero         | `HeroColumns`     | Two-tone headline left, lead right                              | Basalt                    |
| testimonials | `LogoRow`         | Customer marks under a caption                                  | all                       |
| testimonials | `QuoteGrid`       | Plain quotes, 3 across                                          | Kestrel                   |
| testimonials | `QuoteWall`       | Many short posts in masonry columns, fading out                 | Basalt                    |
| testimonials | `StorySpotlight`  | One large customer story beside shorter ones                    | Basalt                    |
| testimonials | `TrustRow`        | A security claim, certification seals and a link                | Kiln, Basalt              |
| features     | `FeatureRow`      | Text column and large picture on a panel; alternate with `flip` | Kestrel                   |
| features     | `FeatureTriptych` | Big claim, then product, customer result, feature list          | Halyard                   |
| features     | `FeatureList`     | Rows that open one at a time, beside a panel                    | Millrace                  |
| features     | `FeatureCards`    | Three cards, each with a picture if given                       | Kestrel, Millrace, Kiln   |
| features     | `LayerStack`      | Stacked bars, each a step stronger                              | Millrace                  |
| features     | `BentoGrid`       | Products as cards, four across, the first twice as wide         | Basalt                    |
| features     | `Tabs`            | One panel, several views, picked with pill tabs (no script)     | Basalt                    |
| pricing      | `PricingTiers`    | Plans side by side with a Monthly/Yearly switch (no script)     | Kiln                      |
| gallery      | `CardGallery`     | A grid of link cards to browse; some wide with a picture        | Kiln, Basalt              |
| stats        | `StatRow`         | Large figures split by hairlines                                | Halyard                   |
| stats        | `MetricCards`     | Figure, change and a small chart                                | Millrace                  |
| blog         | `PostList`        | Date, kind and title in columns (changelog, posts)              | Kestrel                   |
| faq          | `Faq`             | Questions that open in place                                    | Millrace                  |
| cta          | `CtaCenter`       | One centred line and its actions                                | Kestrel, Basalt           |
| cta          | `CtaBand`         | The offer and its actions in a band                             | Halyard, Millrace, Basalt |
| cta          | `CtaPrompt`       | One line and the product's input box, on a glow                 | Kiln                      |
| footer       | `FooterColumns`   | Brand, link columns, legal line and theme switch                | all                       |

All of them render on the server with no client script except the copy
button. Disclosure uses `<details>`; tabs and the billing switch are radio
buttons that the panels answer to with Tailwind's `group-has-*`, written out
in full so Tailwind finds them. Targets are 44px, and each page keeps to one
filled button.

## Using one in a real site

1. Copy the component (and any `ui/` part it imports) into
   `worker/core/views/components/sections/`.
2. Use it from your page with your own content. It already reads your
   theme's tokens, so it takes your brand with no changes.
3. If you copy a whole example, copy its `theme.ts` values into `:root` and
   `.dark` in `worker/index.css` rather than keeping the scoped root.
4. Run `npm run shots` on the page and check it against the design checklist.

## Adding an example

1. Capture the reference: `npm run ref -- <url> --name <slug> --tags ...`, then
   write Take and Leave in its `notes.md`.
2. Reuse the sections here; add a new one under its tag only when no existing
   one fits, and keep it to tokens and props.
3. Make `sites/<slug>/` with `page.tsx`, `theme.ts`, `mocks.tsx` and a
   `README.md`, and add it to `sites/index.ts`.
4. `npm run shots -- /examples/<slug>`, then the `design-review` skill.
