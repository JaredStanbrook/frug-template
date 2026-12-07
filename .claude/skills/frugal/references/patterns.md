# Page patterns

The shape of each kind of page and section, in the template's tokens. Pick
the recipe for the page's job, study the references with the same tag
(`npm run ref -- --list <tag>`), then build. The skeletons are starting
points: keep their structure and tokens, change the content. Built versions
of the section recipes, used in five whole sites, are in `examples/` (see
its README): look there before writing a section from scratch.

Every recipe assumes the rules in `SKILL.md`: the page opens on its content,
theme tokens only, `h-11` controls, both modes, 390px.

## Contents

- [Tags](#tags)
- Screens: [home](#home) · [list](#list) · [detail](#detail) · [form](#form) ·
  [settings](#settings) · [auth](#auth) · [empty](#empty) ·
  [dashboard](#dashboard) · [search](#search) · [profile](#profile) ·
  [onboarding](#onboarding) · [feed](#feed)
- Sections: [nav](#nav) · [hero](#hero) · [features](#features) ·
  [pricing](#pricing) · [faq](#faq) · [testimonials](#testimonials) ·
  [stats](#stats) · [gallery](#gallery) · [blog](#blog) · [cta](#cta) ·
  [footer](#footer)

## Tags

One vocabulary for recipes and references, defined as `TAGS` in
`scripts/lib/design.ts`. `npm run ref` warns on any other tag.

- **Sections:** hero, nav, features, pricing, faq, testimonials, cta,
  gallery, blog, stats, footer
- **Screens:** home, auth, onboarding, empty, settings, search, profile,
  list, detail, form, dashboard, feed

## Screens

### home

**Job:** show the brief's one thing at once. **Structure:** a one-line `<h1>`
naming it, then the thing itself (the collection, the fixtures, the list),
then nothing that competes. **Pitfall:** a hero, a sentence about the site, a
button that leads to what should already be here.

```html
<div class="mx-auto max-w-5xl px-4 pt-8 pb-12 md:pt-12">
  <h1 class="mb-6 text-2xl font-bold tracking-tight">This week's fixtures</h1>
  <!-- the content: a list, grid or table from the recipes below -->
</div>
```

### list

**Job:** scan many items and act on one. **Structure:** title with the one
"New" action on the right, an optional search or filter row, then rows or
cards. A table for data people compare across columns; cards for items with
an image or a lot of text. **Pitfall:** a table that breaks the phone. Wrap it
in `overflow-auto`, or switch to stacked rows below `sm`.

```html
<div class="mx-auto max-w-5xl space-y-6 px-4 pt-8 pb-12">
  <div class="flex items-center justify-between gap-4">
    <h1 class="text-2xl font-bold tracking-tight">Orders</h1>
    <a href="/orders/new" class="inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-content hover:bg-primary/90">New order</a>
  </div>
  <ul class="divide-y rounded-2xl border bg-base-100">
    <li><a href="/orders/1" class="flex min-h-11 items-center justify-between gap-4 px-4 py-3 hover:bg-base-300">
      <span class="min-w-0 truncate font-medium">#1042 · Ada</span>
      <span class="text-sm text-base-content/70">Due Fri</span>
    </a></li>
  </ul>
</div>
```

### detail

**Job:** everything about one item, and what can be done to it. **Structure:**
a back link, `<h1>` with the item's name, its status as a badge, then the
facts as a definition list. Actions sit together, with the destructive one
last and quiet. **Pitfall:** a row of equal buttons where Delete is as loud as
Save.

```html
<div class="mx-auto max-w-3xl space-y-6 px-4 pt-8 pb-12">
  <a href="/orders" class="inline-flex min-h-11 items-center text-sm text-base-content/70 hover:text-base-content">← Orders</a>
  <div class="flex flex-wrap items-center gap-3"><h1 class="text-2xl font-bold tracking-tight">#1042</h1><!-- StatusBadge --></div>
  <dl class="grid gap-x-6 gap-y-3 rounded-2xl border bg-base-100 p-6 sm:grid-cols-[10rem_1fr]">
    <dt class="text-sm text-base-content/70">Customer</dt><dd>Ada Lovelace</dd>
  </dl>
</div>
```

### form

**Job:** collect a few answers without mistakes. **Structure:** one column
(`max-w-xl`), a label above each field, the hint under it, the error under
that in `text-error`, one primary button at the end. Group long forms
under small headings. **Pitfall:** fields side by side in a grid row without
`min-w-0`, so they overflow on a phone; placeholder text used as the label.

```html
<form class="mx-auto grid max-w-xl gap-5 px-4 pt-8 pb-12">
  <h1 class="text-2xl font-bold tracking-tight">New order</h1>
  <label class="grid gap-1.5 text-sm font-medium">Customer
    <input name="customer" class="h-11 w-full rounded-lg border border-base-content/50 bg-base-200 px-3 text-base focus:outline-none focus:ring-2 focus:ring-primary" />
    <span class="text-xs font-normal text-base-content/70">As it appears on the invoice.</span>
  </label>
  <button class="h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-content hover:bg-primary/90">Save order</button>
</form>
```

### settings

**Job:** change how the account or site behaves. **Structure:** sections as
cards, each with a heading, one sentence on what it controls, its fields, and
its own save button. The danger zone goes last, bordered in `error/30`.
**Pitfall:** one giant form with a single save at the bottom.

### auth

**Job:** get someone in, or explain why not. **Structure:** a centred card
(`max-w-sm`), the site's name or mark over it, the fewest fields possible,
errors in sentences. Already built in `views/pages/Login.tsx` and
`Register.tsx`: restyle them, do not rebuild them. **Pitfall:** marketing
copy beside the form.

### empty

**Job:** say what will appear here and how to add the first one.
**Structure:** inside the list's frame, an icon in a `bg-base-300` circle, one
line naming what is missing, one line on what to do, the primary action.
**Pitfall:** "No data", a blank card, or a joke.

```html
<div class="grid place-items-center gap-3 rounded-2xl border border-dashed p-10 text-center">
  <span class="grid h-12 w-12 place-items-center rounded-full bg-base-300"><i data-lucide="inbox" class="h-5 w-5"></i></span>
  <p class="font-medium">No orders yet</p>
  <p class="text-sm text-base-content/70">New orders show up here.</p>
</div>
```

### dashboard

**Job:** what needs attention now. **Structure:** at most four stat tiles
(label small, number large, change in `text-success` or `text-error`),
then the one list that needs action. Charts only when the trend is the point,
coloured `chart-1` to `chart-5`. **Pitfall:** a wall of equal tiles with no
order of importance.

### search

**Job:** find one thing fast. **Structure:** the input first and large
(`h-11`, autofocus on its own page), results under it as list rows with the
match in bold, and an empty result that suggests what to try. Use HTMX
`hx-trigger="input changed delay:300ms"` for live results.

### profile

**Job:** who this is, and what they own here. **Structure:** initials or
avatar, name, one line of detail, then their items as a list. Editing goes
on its own form page, not inline everywhere.

### onboarding

**Job:** get a new account to its first real use. **Structure:** one step per
screen, a step count ("2 of 3"), skip where it is safe. End on the one thing,
populated. **Pitfall:** a tour of features instead of doing the first task.

### feed

**Job:** read new items in order. **Structure:** a single column
(`max-w-2xl`), each item with author, time and content, newest first, more
loaded with `hx-trigger="revealed"`. **Pitfall:** cards inside cards.

## Sections

### nav

The fixed header from `NavBar.tsx`: name on the left, sections in the middle
on wide screens, one action and the account on the right, and a menu on a
phone. Add links through `menuConfig`, not new markup. It carries the
wayfinding, so pages need no "browse" buttons.

### hero

Only on a marketing page that has nothing to show yet. One line naming what
it is, one sentence, one action, and a real picture of the product rather
than an illustration. Never on the home page of a site that has its content
(`SKILL.md`).

### features

Three to six, each an icon, a short title and one sentence, in one grid
with no card around each (as `PartsList` in
`worker/views/components/sections/` does). Say what each does, not how good
it is.

### pricing

Two or three plans side by side (stacked on a phone), the same rows in the
same order in each, the price large, and one plan marked as the usual choice
with `border-primary`. Money is integer cents formatted with `formatCents`.

### faq

`<details>` per question (add `data-stay-open` so a click elsewhere does not
collapse it), the question as the summary at `h-11`, answers short. The
order follows what people actually ask.

### testimonials

Real quotes with a name and context, two or three, no stars unless they come
from a real review count. Structured data must match what is on the page
(`seo.md`).

### stats

Three or four numbers in a row, each with a label, all real and current.
Large number, small label, `tabular-nums`.

### gallery

A grid of images at one aspect ratio (`aspect-[4/3] object-cover`), real alt
text, lazy-loaded. Open a larger view in a native `<dialog>`.

### blog

A list of posts: title, date, one-line summary. The post page is one column
of `max-w-prose` text, with the date and author under the title.

### cta

One sentence and one button at the end of a long page, never in front of the
content. Repeating the nav's main action is enough.

### footer

`worker/views/components/Footer.ts`, rendered by `Layout.tsx`: the name and
tagline beside a Pages column (the nav's own `menuConfig` links) and an
Account column, then a bar with the copyright, the cookie link, the
appearance switch and Back to top. Add a column there for what the nav does
not carry (contact, status, source), not a sitemap of everything.
