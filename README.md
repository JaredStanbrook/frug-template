# frug-template

A production-shaped starter for Cloudflare Workers websites: Hono on the edge,
server-rendered JSX with HTMX, D1 + Drizzle, and a complete authentication and
RBAC system that is configured rather than written.

It is the platform layer extracted from a real application, so the parts that
are tedious to get right — passkeys, TOTP, account lockout, permission checks,
migrations, the build pipeline — are already done and already tested.

**No computer required.** Ask an AI coding agent for the changes you want,
then deploy from the Cloudflare dashboard — Cloudflare builds, migrates and
ships on every push. The full walkthrough is **[docs/deploy.md](docs/deploy.md)**.

## Works with your coding agent

The template is built to be worked on by an AI coding agent, and it does not
tie you to one. Use the harness and the model provider you prefer: OpenCode
(with OpenRouter or any other provider), Claude Code, OpenAI Codex, GitHub
Copilot, Gemini CLI, or another agent that reads `AGENTS.md`.

- **[AGENTS.md](AGENTS.md)** holds the shared project instructions every
  agent reads: architecture, commands, conventions, security, design and
  release rules. Folders with their own rules (`worker/`, `worker/views/`,
  `worker/components/`) have their own `AGENTS.md`.
- **Skills** in `.agents/skills/` hold the reusable workflows: `frugal`
  (building and styling anything here: the frontend/backend split, the steps
  a new feature needs, the theme-token rules), `design` (the two-stage design
  workflow), `design-sandbox` and `design-review`. An agent loads them when a
  task calls for one.
- **Harness configuration is optional** and holds no project knowledge:
  `CLAUDE.md` and `.claude/` adapt the repo for Claude Code, `opencode.json`
  and `.opencode/` for OpenCode. No model, provider or API key is configured
  in the repo; choose them in your harness.

**[docs/agents.md](docs/agents.md)** covers setup for each harness, including
OpenCode with OpenRouter, and what each one supports.

## What you get

| Area        | What's included                                                                                                                                                                                                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**    | Password, PIN, TOTP and passkey/WebAuthn sign-in. Failed-attempt lockout, session limits, an `auth_logs` audit trail. Which methods a site offers is one env var.                                                                                                                     |
| **RBAC**    | Roles, per-role inherited permissions, per-user grants with expiry. `requireUser`, `requireRole`, `requirePermission` middleware and an `AccessControl` service for ownership checks.                                                                                                 |
| **Data**    | Cloudflare D1 with Drizzle ORM. Zod validators derived from the same table definitions, so a schema change propagates to validation and types.                                                                                                                                        |
| **UI**      | Hono JSX server rendering, HTMX for partial updates, Tailwind v4, light/dark/system theming, toasts, dialogs. Lit Web Components only where client state is unavoidable.                                                                                                              |
| **Design**  | A two-stage design workflow (the `design` skill): a fresh static sandbox built from `PRODUCT.md` for you to approve, then a port into the app. Smaller changes use a loop with your brand, reference sites and page recipes. Screenshots of every page in both themes at both widths. |
| **Agents**  | A remote MCP server at `/mcp` with OAuth 2.1, so an AI client or your own agent can use the site as a signed-in user. Two-factor sign-in, a consent screen, and a "Connected apps" list on the profile to disconnect them.                                                            |
| **Tooling** | Vite build for client and worker bundles, TypeScript project references, ESLint, Prettier, Vitest smoke tests, GitHub Actions CI.                                                                                                                                                     |
| **Deploy**  | Cloudflare's Git integration builds, migrates and deploys on every push. `BOOTSTRAP_ADMIN_EMAIL` makes the first admin without a terminal. No CLI in the loop.                                                                                                                        |

---

## Starting a new site

**Use this repository as a GitHub template** — _Use this template → Create a new
repository_. Never configure this repo itself: real resource ids belong in the
repo made from it, or the next site inherits a live database.

Then, in the new repo:

### 0. Write a brief first

Your coding agent builds a far better app when it knows the shape of the thing before the
first table exists, because the schema is the expensive part to change later.

**[docs/brief-prompt.md](docs/brief-prompt.md)** has a prompt you can paste into
any chat assistant — it interviews you and produces a brief in the shape this
template consumes. Paste the result into your coding agent and say "set the
repo up and start building". Prefer to write it yourself? Copy
**[docs/brief-template.md](docs/brief-template.md)**.

**The brief is the only document you write.** The agent keeps it as
`design/brief.md` and works out the rest from it:

| File              | What it is                                                                                                   | Written by                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `design/brief.md` | Everything about the app: data, roles, screens, look. The source for the rest                                | You (from the brief prompt or template)     |
| `PRODUCT.md`      | The design side of the brief: who it is for, what they do, the screens and their states, the feel. No schema | The agent, from the brief, before designing |
| `DESIGN.md`       | The look you approved: every colour, font, spacing and motion token. Locked once approved                    | Design Stage 1, then your approval          |
| `design/brand.md` | What the code looks like now (generated from the CSS), plus voice and rules for small changes                | `npm run brand`, after the design is ported |

Change the brief and ask the agent to update `PRODUCT.md` to match; never edit
both by hand.

The agent then follows `.agents/skills/frugal/references/new-site.md`: it works out
which of D1, KV and R2 the app needs, asks you to create them, configures the
repo, models the domain in one migration, designs the site with the `design` skill,
builds the features, and strips the example.

Three things in the Cloudflare dashboard; the agent does the rest.
**[docs/deploy.md](docs/deploy.md)** is the step-by-step version.

The new site keeps `frugal.json`, which records the template release it was
made from. Later, `npm run template` shows what the template has changed since,
and `npm run template -- upgrade` pulls it in. See
**[docs/template-versions.md](docs/template-versions.md)**.

### 1. Create the resources (dashboard)

**Storage & Databases → D1 → Create**, and **→ KV → Create Instance**. Copy the
**Database ID** (a UUID) and the **Namespace ID** (32 hex). Add an R2 bucket
only if the site stores files.

| Binding | Needed when                                                  |
| ------- | ------------------------------------------------------------ |
| **D1**  | Always — auth and roles live here                            |
| **KV**  | Passkey sign-in is enabled (it holds the WebAuthn challenge) |
| **R2**  | Users upload or download files                               |

A binding declared but not provisioned fails the deploy, so tell the agent which
ones you want and it removes the rest.

These ids are not secrets — they are useless without an API token for your
account, which is why they live in version control.

### 2. Tell your coding agent (chat)

Paste the ids in and say what the site is called. The agent runs:

```bash
npm run configure -- \
  --name my-site --app-name "My Site" \
  --domain my-site.example.com \
  --d1-name my-site-db --d1-id <uuid> --kv-id <32-hex> \
  --admin-email me@example.com
```

which fills every placeholder in `wrangler.jsonc`, validates the ids, and
reports anything still unset. Then it commits and pushes.

### 3. Set the secret + connect the repo (dashboard)

**Settings → Variables and Secrets → Add**, type **Secret**, name
`JWT_SECRET`. Then **Settings → Builds → Connect**, pick the repo, and set:

| Field          | Value            |
| -------------- | ---------------- |
| Build command  | `npm run build`  |
| Deploy command | `npm run deploy` |

`npm run deploy` runs `wrangler d1 migrations apply DB --remote && wrangler
deploy`, so the schema is migrated immediately before the new code goes live.

### 4. Become the admin

Register on the live site with the email you passed as `--admin-email`. That
account is granted `admin` on sign-up, because `BOOTSTRAP_ADMIN_EMAIL` is set.

It only fires while **no admin exists**, so it disarms itself the moment it
works — no terminal, and no standing back door.

### 5. Make it yours

- Ask the agent to design the site ("design the home page"; `/design the home
page` in Claude Code and OpenCode). The `design` skill writes `PRODUCT.md`
  from your brief if it is missing, builds a static sandbox for you to
  approve, then ports it into the app and locks the look in `DESIGN.md`.
- Replace `worker/views/pages/Home.tsx` (a deliberately plain name and tagline)
  with the page that opens on your content: the `design` skill builds it.
- Small changes after that ("make the table denser") skip the sandbox and
  work on the page directly.
- Replace `public/favicon.svg`.
- Edit `menuConfig` in `worker/views/components/NavBar.tsx` to add nav links.
- Delete the Notes example (below) once you've copied its shape.

### Roles, permissions and auth methods

All of it is configuration in `wrangler.jsonc`:

```jsonc
"AUTH_METHODS": "password,passkey,email",          // ways to sign in: + sms, pin
"AUTH_SECOND_FACTORS": "totp,sms,security_key",   // extra security after (docs/sign-in.md)
"ROLES_AVAILABLE": "user,admin",
"ROLES_DEFAULT": "user",                  // assigned at registration
"ROLES_RESTRICTED": "admin",              // cannot be self-assigned via the API
"PERMISSIONS_AVAILABLE": "posts.read,posts.create,posts.update.any",
"ROLES_INHERENT": "user:posts.read,posts.create;admin:*"
```

`resource.action` grants the action **on rows you own**; `resource.action.any`
grants it on anyone's; `*` expands to everything in `PERMISSIONS_AVAILABLE`.
Mirror the resource names in the `Resource` type in
`worker/services/access.service.ts`.

Disabled auth methods vanish from the UI and their API routes return 404 — you
never delete code to turn one off.

---

## Adding a feature

The `notes` feature is a complete worked example — schema, validation,
guarded routes, ownership checks, HTMX fragments and soft deletes — in four
small files. To build your own, copy its shape:

1. **Schema** — `worker/schema/note.schema.ts`. Define the Drizzle table,
   spread `ownershipColumns` for `userId` + timestamps, and derive Zod
   schemas with `drizzle-zod`.
2. **Migration** — `npm run gen`. Cloudflare applies it on the next deploy.
3. **Views** — `worker/views/notes/NoteComponents.tsx`. Pure functions of
   props; no data access. Give every HTMX-swappable fragment a stable `id`.
4. **Routes** — `worker/routes/notes.tsx`. Guard with `requireUser`, validate
   with `zValidator`, authorize with `AccessControl`, respond with
   `htmxResponse`.
5. **Mount** — add the router in `worker/app.tsx` and a nav link in `NavBar.tsx`.
6. **Permissions** — add the strings to `PERMISSIONS_AVAILABLE` and the
   resource to the `Resource` type.

Then delete the notes files: `worker/schema/note.schema.ts`,
`worker/routes/notes.tsx`, `worker/views/notes/`, and its references in
`worker/app.tsx`, `worker/routes/dev.tsx` and `NavBar.tsx`.

---

## Installing a starter kit

A starter kit adds a whole feature (a CRM, bookings, invoicing) without
editing any of your files.

**From your phone:** open your site's repo on github.com in the browser,
**Add file → Upload files**, pick the kit's `.zip` and commit it to your main
branch. The **Install starter kit** action installs it, deletes the zip and
pushes; Cloudflare deploys it. Or ask your cloud coding agent to install it
from the repo. Walkthrough: [docs/deploy.md](docs/deploy.md#add-a-starter-kit).

With a terminal, download the kit's `.zip`, then from the site's folder:

```sh
npm run kit add ./frug-kit-crm-1.0.0.zip --dry-run   # see what it will do
npm run kit add ./frug-kit-crm-1.0.0.zip             # install it
npm run kit list                                     # what is installed
npm run kit doctor                                   # check for problems
npm run kit remove crm                               # uninstall (keeps its data)
```

`add` checks the kit works with your template version and clashes with
nothing, then installs it, and undoes everything if any step fails. It ends by
listing the settings to fill in `.dev.vars` and the page to open. `remove`
keeps the kit's data unless you add `--drop-data` and type the kit's name.
Details: `docs/kits.md`.

## Commands

You do not need any of these — Cloudflare runs the build and deploy. They are
here for local work, and for your coding agent to run on your behalf.

| Command                                  | Does                                                               |
| ---------------------------------------- | ------------------------------------------------------------------ |
| `npm run configure -- --help`            | Fill in `wrangler.jsonc` for a new site                            |
| `npm run dev`                            | Vite dev server with hot reload at `:3000`                         |
| `npm run build`                          | Generate types, typecheck, build client + server bundles           |
| `npm run deploy`                         | Migrate, then deploy — **this is the dashboard's Deploy command**  |
| `npm run preview`                        | Build, then run the real worker under Wrangler                     |
| `npm run typecheck`                      | `tsc -b`                                                           |
| `npm run lint`                           | ESLint                                                             |
| `npm run format:write`                   | Prettier                                                           |
| `npm run test`                           | Vitest                                                             |
| `npm run gen`                            | Regenerate Drizzle migrations and Wrangler types                   |
| `npm run migrate:local` / `:remote`      | Apply D1 migrations (targets the `DB` binding)                     |
| `npm run create-admin:local` / `:remote` | Create or promote an admin directly                                |
| `npm run shots`                          | Screenshot pages in light/dark, desktop/phone into `design/shots/` |
| `npm run find -- <tag>`                  | Search component libraries for a section to adapt                  |
| `npm run brand`                          | Write `design/brand.md` from the code (`-- --from <url>` too)      |
| `npm run ref -- <url> --tags …`          | Capture a reference site into `design/references/`                 |

Run `npm run gen` after **any** change to `worker/schema/` or `wrangler.jsonc` —
it regenerates both the SQL migration and `worker-configuration.d.ts`.
`npm run build` regenerates the types on its own, which is why Cloudflare's
build works without the generated file being committed.

Bun works for all of these too; `package-lock.json` is committed because npm is
what Cloudflare's build image detects most reliably.

---

## Layout

```
worker/
  index.ts          Worker entry: CORS, global middleware, error handling
  app.tsx           Router — mount feature routers here
  types.ts          Bindings (KV/DB/R2/vars) and request-scoped Variables
  config/           app.config.ts (branding), auth.config.ts (auth + RBAC)
  middleware/       config, db, auth, guard (RBAC), renderer (SSR layout)
  schema/           Drizzle tables + Zod validators
  services/         auth.service, roles.service, access.service
  routes/           web/ (pages), api/ (JSON), admin/ (RBAC-gated), notes.tsx
  mcp/              /mcp for agents: OAuth server, /authorize consent, tools/
  views/            Layout, pages/, components/, per-feature folders
  components/       Client-side Lit Web Components + main.ts entry
  lib/              crypto, htmx-helpers, utils
drizzle/            Generated migrations — commit these
scripts/            configure, create-admin, shots, brand, ref, find, template,
                    agent-setup.sh (npm install + wrangler types)
tests/              Vitest smoke tests
design/             The brief, brand, reference sites and screenshots
docs/               Brief prompt and template, deploy, upgrades, MCP clients,
                    agent harnesses
.agents/skills/     Portable agent skills (frugal, design, design-sandbox, design-review)
AGENTS.md           Shared agent instructions (also in worker/, views/, components/)
CLAUDE.md, .claude/ Claude Code adapter (imports AGENTS.md, links the skills)
opencode.json, .opencode/  OpenCode adapter (MCP server, /design command)
examples/           Example sites served at /examples under `npm run dev`
_sandbox/           Design Stage 1's static sandbox (git-ignored)
```

Path aliases: `@server/*` → `worker/*`, `@views/*` → `worker/views/*`,
`@components/*` → `worker/components/*`.

---

## Conventions

- **Money is integer cents.** Convert at the edges with `dollarsToCents` and
  `formatCents`; never store or arithmetic on floats.
- **Soft delete.** Set `deletedAt` and filter with `isNull(...)` rather than
  deleting rows, so audit history survives.
- **Server-render first.** Reach for HTMX fragments before a Web Component.
  Components in `worker/components/` are for state the server genuinely cannot
  hold — WebAuthn ceremonies, theme preference, modals.
- **Never return a raw `users` row.** `Auth.toSafeUser()` strips
  `passwordHash`, `pin` and `totpSecret` and hydrates roles and permissions.
  Every path out of the auth service goes through it.
- **`/dev` is admin-gated** because it dumps every table. Delete the router
  for sites handling sensitive data.

---

## Security checklist before going live

- [ ] `JWT_SECRET` set as a **Secret** in the dashboard — not a Variable, not a
      Build variable, never in `wrangler.jsonc`
- [ ] `RP_ID` and `ORIGIN` match the deployed hostname exactly, and
      `MCP_SERVER_URL` is `<ORIGIN>/mcp`
- [ ] `JWT_EXPIRY` is in **seconds** (`86400` = 24h), not milliseconds
- [ ] `ALLOWED_EMAILS` set if registration should be invite-only
- [ ] `ROLES_RESTRICTED` includes every privileged role
- [ ] Admin account created via the `BOOTSTRAP_ADMIN_EMAIL` flow, and the
      variable cleared afterwards
- [ ] `/dev` router deleted or confirmed admin-only
- [ ] `grep -in "change.me\|0000000\|frugal-template-db\|0d98fddd\|70192fe3\|frugal.stanbrook" wrangler.jsonc`
      returns only comment lines (the last three are the template demo's own
      D1 and KV, which a new site must not keep)
- [ ] `npm run lint && npm run typecheck && npm run test` all green

---

## Apps on the same stack

Standalone projects that follow this template's conventions (Hono, server-rendered JSX, HTMX,
D1) but are not sites made from it. They are separate repos and get no template upgrades.

- **[frugal-brain](https://github.com/JaredStanbrook/frugal-brain)**: a personal AI second
  brain you message over WhatsApp, email or the web. Rules answer most messages for free; the
  rest climb a cheap-first Claude model ladder behind daily and monthly budget caps.

---

## Licence

The template is free and open source under the [MIT License](LICENSE). A site made from it
keeps that file, since MIT asks for its notice to stay with the code, and can put its own work
under whatever terms it likes. Components adapted from outside libraries carry those libraries'
licences, listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
