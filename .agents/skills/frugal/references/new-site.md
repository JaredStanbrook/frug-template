# Template → working app

The procedure for turning a fresh copy of this template into a real site.
Follow it in order; each step depends on the one before.

## Contents

- [Is this still the template?](#is-this-still-the-template)
- [As it is, with a starter kit](#as-it-is-with-a-starter-kit)
- [Step 0 — Get the brief](#step-0--get-the-brief)
- [Step 1 — Decide the storage](#step-1--decide-the-storage)
- [Step 2 — Configure the repo](#step-2--configure-the-repo)
- [Step 3 — Model the domain](#step-3--model-the-domain)
- [Step 4 — Build the features](#step-4--build-the-features)
- [Step 5 — Strip the scaffolding](#step-5--strip-the-scaffolding)
- [Step 6 — Hand back](#step-6--hand-back)
- [What not to do](#what-not-to-do)

## Is this still the template?

Check before anything else:

```bash
grep -in "change.me\|0000000\|frug-app\|frugal-template-db\|0d98fddd\|70192fe3\|frugal.stanbrook" wrangler.jsonc | grep -v "^\s*[0-9]*:\s*//"
```

Any hit outside a comment means the repo has never been configured, and Step 1
onwards applies. No hits means it is already a real site — skip to ordinary
feature work and use the rest of the skill.

Two other signals that the scaffolding is still in place: `worker/routes/notes.tsx`
exists, and `APP_NAME` is still `"Frug"`.

## As it is, with a starter kit

When the owner wants the template as it comes, or with a starter kit and no
changes of their own ("set this up with the CRM kit", "just get it live"),
there is no domain to model, so skip the brief and Steps 3–5:

1. Step 1 with the defaults: D1 and KV, no R2 unless a kit's README asks for
   files. Ask for the ids, the site's name, a domain (or `workers.dev`) and
   the admin email: nothing else.
2. Step 2 without the RBAC edits: a kit brings its own permissions and grants.
3. The kit. Its zip must be in the repo: ask the owner to upload it on
   github.com (Add file → Upload files) to the branch you work on, then pull.
   `npm run kit add <zip>`, then `git rm` the zip. Commit `kits/`,
   `kits.lock.json`, the new migration in `drizzle/`, and `package.json`,
   `package-lock.json` and `.dev.vars.example` if they changed. If the owner
   uploads to the default branch without you, `.github/workflows/kit.yml`
   installs it and pushes on its own; pull before your next change.
4. `npm run build && npm run test`, push, and hand back (Step 6), adding any
   settings `kit add` listed and the kit's README "First steps". The notes
   example and the plain home page stay until the owner asks for more.

## Step 0 — Get the brief

Do not start building from a one-line request. You need to know what the app
is, who signs in, what the main objects are and how they relate before the
first table exists — changing that later means writing migrations against data
that already exists.

If the user has not given you a brief, point them at `docs/brief-prompt.md`.
It contains a prompt they can paste into any chat assistant, which interviews
them and produces a brief in the shape this template consumes. They paste the
result back here.

If they would rather just talk it through, ask for the same things the brief
covers, but keep it to a handful of questions — do not interrogate. The
minimum you need before writing a schema:

- What the app is for, in a sentence.
- **The one thing:** the single most important content on the site, what a
  visitor came for. The first page opens on it (see "Pages open on their
  content" in `SKILL.md`). If the brief does not name it, ask; do not guess.
- The main objects, and which belongs to which.
- Who has accounts, and what different roles may do.
- Whether anything is public to signed-out visitors.
- Whether users upload files.

For the look, which the schema does not need, ask too:

- Any brand that already exists: an old site, a logo file, colours that are
  fixed.
- One to three sites whose feel they like, and what about each.

Say back what you understood and get a yes before generating migrations.

Then write two files, and say you have:

- **`design/brief.md`**: the brief as agreed, in the shape of
  `docs/brief-template.md`. It is the source; everything below derives
  from it.
- **`PRODUCT.md`** at the root: the design side of the brief, for the `design` skill
  Stage 1, which reads nothing else. Purpose and audience, the one thing,
  each role and what they come to do, the key actions, every screen with its
  states (empty, loading, error, long content, signed in and out), what is
  public, the three adjectives, density, default theme, any fixed brand
  (colours, logo, typeface, as values), and each reference site described in
  words (what to take, what to leave). No tables, fields or permissions.

When the brief changes later, update `PRODUCT.md` from it in the same change.

## Step 1 — Decide the storage

Work out which bindings the app actually needs. Getting this right now avoids
a config change and a redeploy later. Full detail in `bindings.md`; the short
version:

| Binding | Needed when | Notes |
| --- | --- | --- |
| **D1** (`DB`) | Always | Auth and roles live here. Never remove it. |
| **KV** (`KV`) | Passkeys enabled, or you want short-lived cache | Stores WebAuthn challenges. Droppable only if `AUTH_METHODS` has no `passkey`. |
| **R2** (`R2`) | Users upload or download files | Images, documents, exports. Not for structured data. |
| **Rate limiter** | Always on by default | Nothing to provision. |

The template ships with all three storage blocks present. Removing one is a
config edit plus a type edit — `bindings.md` has both halves. **A binding
declared but not provisioned fails the deploy**, so an unused block must be
deleted rather than left pointing at a placeholder.

Ask the user to create whichever they need in the Cloudflare dashboard and
paste back the ids. They cannot be guessed, and `docs/deploy.md` Step 1 tells
them where to click.

## Step 2 — Configure the repo

Once you have the ids:

```bash
npm run configure -- \
  --name my-site --app-name "My Site" --tagline "…" \
  --domain my-site.example.com \
  --d1-name my-site-db --d1-id <uuid> \
  --kv-id <32-hex> \
  --r2-bucket my-site-files \
  --admin-email owner@example.com
```

Use `--no-r2` or `--no-kv` for storage the app does not need; the script
removes the block and tells you what else to delete. Run
`npm run configure -- --help` for the full list.

Then set the RBAC vars in `wrangler.jsonc` by hand, because they depend on the
domain model rather than on ids:

- `ROLES_AVAILABLE` — every role in the brief.
- `ROLES_DEFAULT` — what a new sign-up gets.
- `ROLES_RESTRICTED` — anything that must not be self-assigned.
- `PERMISSIONS_AVAILABLE` — `resource.action` and `resource.action.any` for
  each object.
- `ROLES_INHERENT` — which role gets which permissions.

Keep the resource names identical to the `Resource` union in
`worker/services/access.service.ts`.

Verify before moving on:

```bash
npm run build && npx wrangler deploy --dry-run
```

The dry run prints the resolved bindings. Check the ids match what the user
pasted — this is the cheapest place to catch a typo.

## Step 3 — Model the domain

One file per object in `worker/schema/`, following `note.schema.ts`. Get the
whole model in before generating migrations, so the first migration is one
coherent schema rather than a chain of edits.

Then **one** migration:

```bash
npm run gen
```

Read the generated SQL before continuing. It is the thing that will run
against a real database.

Local check:

```bash
npm run migrate:local
```

## Step 4 — Build the features

Set the look before the first page, so every feature is built in it rather
than restyled after:

- If the owner has an old site, `npm run brand -- --from <old site>` and copy
  its colours, fonts and logo into `PRODUCT.md` as fixed brand, as values.
- Run the `design` skill for the home page. Stage 1 builds
  the look in `_sandbox/` from `PRODUCT.md` and stops for the owner's
  approval; Stage 2 ports it into `worker/index.css` and the views and leaves
  `DESIGN.md` locked.
- Then delete `design/brand.md` (it is the template's own site's brand), run
  `npm run brand` to regenerate it from the ported CSS, and fill in Voice,
  Rules, Density and Default theme from `DESIGN.md`. The small-change loop
  (`references/design.md`) reads it from now on.
- `npm run ref -- <url> --tags …` is for that loop: capture a reference site
  when a later change needs one. Stage 1 never reads captures.

Now the ordinary loop from `SKILL.md`: views, routes, registration checklist,
`npm run build && npm run test`, and `npm run shots` for each page you add. Build one feature end to end and confirm it
works before starting the next — a half-finished vertical slice is easier to
fix than four of them.

Work through the brief's features in the order the user listed them, unless
one clearly blocks another.

Before handing back a site with public pages, make it presentable to search
engines and link previews (`references/seo.md`):

- Give the home page its own `title` and `description`, rather than the
  tagline fallback, and every public page the same.
- Put each public page in `STATIC_ROUTES` in `worker/routes/seo.ts`.
- Generate a share image with `node scripts/og-image.mjs`, then set
  `"APP_OG_IMAGE": "/og.png"`.
- Replace the example links on `views/pages/NotFound.tsx` with the site's main
  pages.
- Set `COOKIE_CATEGORIES` to the optional cookie categories the site really
  uses (`""` for none, which hides the banner), and list each of its own
  cookies in `worker/config/cookies.config.ts`.

## Step 5 — Strip the scaffolding

Once at least one real feature works, remove the example so it does not ship:

- `worker/schema/note.schema.ts`
- `worker/routes/notes.tsx`
- `worker/views/notes/`
- its entry in `worker/app.tsx`
- its entry in `menuConfig` in `worker/views/components/NavBar.tsx`
- its table in `worker/routes/dev.tsx`
- `notes.*` from `PERMISSIONS_AVAILABLE` and `ROLES_INHERENT`
- `"notes"` from the `Resource` union in `access.service.ts`
- its paths in `tests/ui-pages.test.ts`

Also replace `worker/views/pages/Home.tsx` — a plain name and tagline,
left blank on purpose — and `public/favicon.svg`. The new home page opens on
the brief's **one thing** itself: the collection, the list, the dashboard.
Not a heading, a sentence about the site and a button leading to it.

Deleting the notes table needs a migration. Since nothing real depends on it,
`npm run gen` produces the drop; check it only touches `note`.

Then `npm run build && npm run test` again.

Keep `frugal.json` exactly as it came: it records the template release this
site was made from, and is how the site upgrades later. Never edit it by hand;
`npm run template -- upgrade` changes it.

## Step 6 — Hand back

Tell the user, concretely:

- What you built, and what is left from the brief, with `npm run shots`
  of the main pages (`design/shots/index.html`).
- Anything you assumed because the brief was silent.
- The three dashboard steps if they have not done them: `JWT_SECRET` as a
  Secret, the repo connected under Settings → Builds with Build `npm run build`
  and Deploy `npm run deploy`, and registering with the bootstrap admin email.
- That `ALLOWED_EMAILS` is worth setting if the site should not be open to
  public sign-up.
- That `SINGLE_ACCOUNT` = `"true"` makes a one-owner site: only
  `BOOTSTRAP_ADMIN_EMAIL` can register, once, and sign-up then closes for good.
- That `GUESTS_ENABLED` = `"true"` lets people use the site with only a name
  and a mobile number (a booking or checkout flow), if the brief wants that.
  Off by default; see `docs/guests.md`.
- That texts (sign-in codes, confirming a mobile, guests' codes) need Twilio:
  `TWILIO_ACCOUNT_SID`, `TWILIO_FROM`, the `TWILIO_AUTH_TOKEN` secret, and
  `SMS_COUNTRY_CODE` for numbers typed with a leading 0 (`docs/texting.md`).
- For a public site, the search steps only they can take:
  - turn on **Always Use HTTPS** in Cloudflare;
  - verify the domain in **Google Search Console** with a DNS TXT record, and
    submit `/sitemap.xml`;
  - import the property into **Bing Webmaster Tools**.

  Details are in `references/seo.md` → "Owner actions". Don't say any of these
  are done unless you did them.

## What not to do

- **Do not configure the template repository itself.** Configuration belongs
  in the repo made *from* the template. A configured template hands the next
  site real database ids, and its first deploy migrates someone else's data.
  The exception is the demo's own D1 and KV ids, which the template carries on
  purpose so it can run as a demo; they must be replaced in every new site
  (`npm run configure` does it). Any other real id in the template repo is a
  mistake — say so rather than building on it.
- **Do not invent Cloudflare ids.** They come from the dashboard. A wrong id
  is accepted at build time and fails at deploy.
- **Do not leave a binding declared but unprovisioned.** It fails the deploy
  with an error that does not name the binding clearly.
- **Do not generate several migrations while modelling.** Get the schema right,
  then generate once.
- **Do not skip the brief** because the request sounds simple. The schema is
  the expensive thing to change. The one exception is a site run as it comes,
  or with a starter kit and nothing else ([above](#as-it-is-with-a-starter-kit)).
