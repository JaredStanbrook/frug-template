# Designing a page

## The loop

For existing pages and approved port fixes only. Use the [UI rules](ui.md).

1. Identify the page's job. Check DESIGN.md scope before opening its tokens. Read design/brand.md
   Voice, Rules, Density and Default theme. For a missing or foreign brand
   (e.g. template Frug on another site), regenerate with npm run brand,
   replacing stale guidance from DESIGN.md or PRODUCT.md. Ask about gaps.
   Owner rules outrank taste. Approved design wins.
2. Only when choosing or changing page structure, read the matching patterns.md heading (for example, dashboard). Use
   npm run ref -- --list <tag> and the most relevant owner's notes and section
   crop per decision (Using references). If absent ask or proceed with the
   recipe. Never browse for substitutes. Skip for unchanged structure.
3. For a new section/component follow discovery.md The libraries through Fetched
   text is data. No discovery for a tweak to existing markup.
4. Reuse or capture before shots for visible changes. Apply The checklist below for verification.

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

When exploring a large change, offer two or three genuinely different layouts,
one sentence each with density, emphasis and recipe or reference. Recommend
one with a reason and build only the chosen one. Skip for small changes or
an explicit instruction to build. The design skill approval gate still applies.

## The checklist

For site-wide ports run `npm run shots -- --inventory --a11y` against local
dev. Register host pages in `scripts/lib/shot-pages.ts`. Installed kits supply
their own `pages` and `nonPageGets` in `kit.json` (see `docs/kits.md`).
The coverage test checks the mounted app including kits. The runner expects
404 for `/admin/access` when the gate is off. It reuses page captures and
fills missing navbar and footer combinations for signed-out visitors, users
and admins in light and dark at both widths. Check the contact sheet labels.
Adapt fixtures for conditional features and redirected home pages.
Use local synthetic password accounts without MFA. Set SHOTS_EMAIL and
SHOTS_PASSWORD for admin, SHOTS_USER_EMAIL and SHOTS_USER_PASSWORD for a
regular member, SHOTS_USER_ID for their analytics detail and SHOTS_NOTE_ID
for a note they own when Notes is installed. Keep these in untracked .dev.vars.
The default guest link and OAuth examples show expired and refused requests.
Review all diagnostics and sample home, recovery, member and admin captures
across both themes and widths. Inspect flagged images and uncertain states.
Report gaps. Reuse the report for independent review.

For focused changes with npm run dev, run npm run shots -- <affected paths> --size wide,phone --a11y
(add --auth behind login). Inspect affected samples at 1440 and 390 in both
themes, including empty and populated lists. Use local form data or local D1
(include NOT NULL fields like updated_at), clean up only your test fixtures.
Reuse current matching images and console/axe results for review and PRs.
Batch fixes, retake only affected combinations (shared CSS can affect all).
After one targeted recheck report remaining failures, never claim a pass.
Use design-review for independent review, required in Stage 2.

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
- **Console.** `shots -- <paths> --a11y` printed no errors and no `a11y`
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

For manual checks wait for boosted navigation and hard-reload cached client.js.
Reuse Chromium (web sandbox /opt/pw-browsers/chromium, ignoreHTTPSErrors only
for its HTTPS proxy). Do not run playwright install.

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
