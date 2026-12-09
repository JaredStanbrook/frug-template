# Designing a page

> New pages, new looks and big restyles go through the `design` skill's two stages
> (`_sandbox/` from `PRODUCT.md`, then a port), not this loop. This loop is
> for changes to a page that already exists, and for Stage 2's fixes once
> `DESIGN.md` is approved. `DESIGN.md`, when present, outranks `brand.md`.
>
> The documents: the owner writes the brief (`design/brief.md`); the agent
> writes `PRODUCT.md` from it (the design side, for Stage 1); Stage 1 writes
> `DESIGN.md` (the approved tokens); `npm run brand` writes `brand.md` from
> the code once the design is ported, plus hand-written Voice and Rules.

The loop for any new page, any restyle, and every "make it look better". It
sits on top of the styling rules in `SKILL.md` and `styling.md`, which still
hold: theme tokens only, 44px targets, both modes, 390px.

## Contents

- [What you design with](#what-you-design-with)
- [The loop](#the-loop)
- [Using references](#using-references)
- [Directions](#directions)
- [The checklist](#the-checklist)
- [Commands](#commands)
- [Bringing in a brand or a design-tool export](#bringing-in-a-brand-or-a-design-tool-export)

## What you design with

| Input | Where | Made by |
| --- | --- | --- |
| The brand | `design/brand.md` | `npm run brand`, then Voice, Rules, Density and Default theme by hand |
| References | `design/references/<name>/` | `npm run ref -- <url> --tags …`, then Take and Leave by hand |
| Recipes | `references/patterns.md` | This skill: the shape of each kind of page and section |
| Component libraries | HyperUI, daisyUI, Flowbite, Preline, searched live | `npm run find` and the HyperUI MCP server (`discovery.md`) |
| Built sections | `examples/` | The template: whole example sites and their section components, by tag (`examples/README.md`). The fallback when no library has a better fit |
| The brief | `design/brief.md`, summarised for design in `PRODUCT.md` | The owner (`docs/brief-prompt.md`); `PRODUCT.md` by the agent from it |
| The approved look | `DESIGN.md`, when the `design` skill has run | design Stage 1, approved by the owner |

`design/brand.md`'s hand-written sections outrank everything else here. If
Rules says a colour never carries text, no reference or recipe changes that.

## The loop

1. **Read the brand.** Open `design/brand.md`. If it is missing, or its
   heading names another app (`# Frug brand` is the template's own site),
   delete it, run `npm run brand` and fill in Voice, Rules, Density and
   Default theme from `DESIGN.md`, or from `PRODUCT.md` if there is none. Ask the owner about anything the brief does
   not say.
2. **Name the page's job** in a sentence: what someone came to this page to
   do or see. Pick its recipe from `patterns.md`. The page opens on its
   content (`SKILL.md`, "Pages open on their content").
3. **Study the references** that share the recipe's tag:
   `npm run ref -- --list <tag>`. Read their `sections/*.jpg` and `notes.md`.
   No reference for that tag yet? Ask the owner for a site they like for it,
   or go on from the recipe alone. Do not browse for one yourself.
   (Component libraries are different. Step 5 searches them.)
4. **Offer directions** for a new page or a big restyle (see below), and
   build the one the owner picks. Skip this for small changes, or when told
   to just build.
5. **Find before you build.** For each section or component the recipe
   needs, search the component libraries first: `npm run find -- <tag>`.
   Fetch the three to five strongest candidates, choose the one that best
   fits the recipe and reference, and adapt it into theme tokens, Hono JSX
   and HTMX, crediting it on the file's first line. `discovery.md` covers
   the whole step. If no library has a better fit, use the template's own
   section: `examples/components/sections/<tag>/` is built and token-only,
   and `/examples` (under `npm run dev`) shows five whole sites made from
   it. Either way the result goes in `worker/views/components/sections/`,
   alongside the components that exist (`worker/views/components/`, the
   patterns in `styling.md`).
6. **Look at it.** Run `npm run shots -- <paths> --a11y` (`--auth` for a page
   behind sign-in), read every PNG it wrote, and go through the checklist
   below. Fix what fails and shoot again. After three rounds, stop and report what is
   still open, rather than going round again. A page that lists records
   needs two looks: empty, and with a few real-looking rows. Add those
   through the app's own form (or `npx wrangler d1 execute DB --local`,
   giving every `NOT NULL` column, `updated_at` included), and delete them
   when done.
7. **Show it.** Put the shots in the pull request. `AGENTS.md` asks for
   before-and-after screenshots of any visible change. Shoot the old page
   before you start if it is a restyle.

For a second opinion, hand the paths to the `design-review` skill (as a subagent where the
harness has one). It shoots
the pages, reads them and returns ranked findings against the same checklist,
without editing anything. design Stage 2 uses this checklist and the
reviewer to verify its port.

## Using references

A reference shows how someone else solved the same layout problem. Take the
solution, never the surface.

- **Take:** the layout (what sits where, how many columns, what leads), the
  rhythm (the spacing between and inside sections), the density, the
  hierarchy (what is big, what is quiet), and how an interaction works.
- **Leave:** their colours, fonts, copy, logos, images and illustrations.
  Those come from `design/brand.md`. A page that looks like the reference
  with the colours swapped is a copy, not a design.
- **Translate, do not measure.** "Generous space above each section, small
  label over a large heading" becomes the template's spacing scale and type
  sizes. Never copy pixel values or class names from a reference. (A
  reference is someone's site. A component library publishes its code to be
  reused under its licence, which is why `discovery.md` adapts library code
  and this section never copies a reference's.)
- **One reference per decision.** Borrow the footer from one site and the
  pricing table from another if each is best at its part, but say which part
  came from where.
- **Write it down.** After studying a reference, fill in its `notes.md`: a
  line per thing to take, naming the section file, and what to leave. The
  next design session starts from those notes, not from scratch.

## Directions

A direction is a short way to describe one possible design: a layout idea, a
density and where the emphasis falls, tied to a recipe and a reference. Offer
two or three, a sentence each, before building anything big:

> A. Dense table first, like `references/linear-list` sections/02: every
> order on one screen, filters in the nav.
> B. Cards in a two-column grid with the status as the loudest thing, like
> `references/stripe-dashboard` sections/03.

Make them genuinely different (layout, not just colour), and say which one
you would pick and why. Build only the chosen one.

## The checklist

Go through it with the PNGs open, in both modes and at both widths.

- **One job.** The page opens on its content. There is one `<h1>` and at most
  one primary action in view.
- **Hierarchy.** What matters most is the largest or strongest thing; what
  matters least is quiet. Three to four type sizes on a page, no more.
- **Alignment.** Left edges line up down the page. Spacing comes from one
  scale and repeats; nothing is nudged by eye.
- **Contrast.** Text meets WCAG AA (4.5:1, 3:1 for large text) in light
  *and* dark. Muted text on a muted fill is the usual failure.
- **Touch.** Every control is 44px tall (`h-11`). Nothing that matters
  appears only on hover.
- **Phone.** At 390px nothing scrolls sideways, nothing is cut off, and the
  primary action is reachable without hunting.
- **States.** Empty, loading and error look designed: an empty list says what
  will appear and how to add the first one.
- **Brand.** Every colour, font and radius comes from the tokens, and the
  page keeps `design/brand.md`'s Rules.
- **Words.** They name things; they do not sell them. No hero, no slogan as
  a heading, no paragraph explaining the page.
- **Console.** `npm run shots -- --a11y` printed no errors and no `a11y`
  violations for the page.
- **Motion.** Each effect has a job and plays once; nothing is hidden with a
  bare `opacity-0` (`styling.md`, "Motion"). The shots run with reduced
  motion, so they show what those visitors see: everything, settled.
- **Credit.** A section adapted from a component library names its source on
  its first line, and no library script hook (`x-data`, `data-accordion`,
  `hs-*`) is left in the markup (`discovery.md`).

## Commands

| Command | Does |
| --- | --- |
| `npm run shots` | Screenshots every page in `STATIC_ROUTES`, light and dark, desktop and phone, into `design/shots/` with a contact sheet (`index.html`). Pass paths to shoot only those; `--auth` signs in with `SHOTS_EMAIL`/`SHOTS_PASSWORD` from `.dev.vars`; `--only dark`, `--size phone`; `--a11y` also runs axe-core's WCAG A/AA checks in every theme and size. Needs `npm run dev` running. |
| `npm run find -- <tag or words>` | Searches HyperUI, daisyUI, Flowbite and Preline live and lists candidates, then the template's own sections. `npm run find -- get <library>:<id> [--variant n]` saves one to `design/found/`. See `discovery.md`. |
| `npm run brand` | Writes the generated block of `design/brand.md` from `worker/index.css` (and the local files it imports, `var()`s resolved), `wrangler.jsonc` and `public/`. Hand-written sections are kept. |
| `npm run brand -- --from <url>` | Also reads a live site's colours, fonts and radius, in OKLCH, into an Imported block, with screenshots in `design/brand/`. |
| `npm run ref -- <url> --tags a,b` | Captures a reference into `design/references/<name>/`: full page at both widths, one crop per section, and `notes.md`. `--name` sets the folder. |
| `npm run ref -- --list [tag]` | Lists references, by tag, with the first thing each says to take. |

All of them but `find` use Playwright, which is not a dependency (see
`scripts/lib/browser.ts`). In a web session Chromium is already on disk.

## Bringing in a brand or a design-tool export

**An old site the owner is rebuilding.** Run
`npm run brand -- --from <its url>`, then map the Imported values onto the
theme variables in `worker/index.css`: page background to `--color-base-200`,
button to `--color-primary`, and so on. Write `.dark` yourself if the site has no
dark mode. Dark values are not the light ones inverted (`styling.md`). Only
import a brand the owner owns. Someone else's site goes in
`design/references/` as a reference, where its colours are on the Leave
list.

**An export from a design tool** (a `design/` bundle of tokens, components
and boards from a design canvas): see "Bringing in a design-tool export" in
`styling.md`. Import its tokens unchanged and point the semantic tokens at
them, so a new export drops straight in. Read its boards as layout specs for
the matching recipe.
