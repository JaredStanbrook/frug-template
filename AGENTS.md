# Frugal agent instructions

Read applicable AGENTS.md files once before editing worker/, worker/views/
or worker/components/. Search headings first. Read matching sections through
the next peer or higher heading. References below are in
`.agents/skills/frugal/references/`. Harnesses share these rules (docs/agents.md).

Use the frugal skill only for new sites, upgrades or major features (new
tables, route groups or page sets). Before building, run `node scripts/checkout.ts` once
and repeat after origin or config changes. Follow [setup](.agents/skills/frugal/references/setup.md).

## Workflow

- Read affected files, callers and tests. Make the smallest complete change
  including fixtures and registration. Delegate independent research or review
  when supported, otherwise do it sequentially. Keep model/provider choices
  in the harness. Do not read sandbox artifacts.
  Only the design workflow uses _sandbox/ and design/sandbox/ (port parity only
  in Stage 2). New pages, looks and major restyles require the design skill.
- TypeScript, two spaces, double quotes, semicolons, Prettier width 100.
  Match nearby naming and comments. Explain why. Keep PRs focused and use
  Conventional Commits (CONTRIBUTING.md). Include schema/migration notes
  and before/after screenshots for visible changes.
- Run npm run lint, npm run format, npm run build and npm run test before
  finishing and before pushing. Follow UI checks below. Report failures
  with relevant output. Keep plain npm and the generated Wrangler types step.
- Ask before external or hard-to-undo actions including pushing, deploying,
  deleting data or changing Cloudflare config. Every push triggers Cloudflare
  build then deploy (migrations first). Watch Settings → Builds after a push.
  See docs/deploy.md for setup, failures and recovery.

## Task references

- Fresh checkout or command help: [local verification](docs/agents.md#local-verification).
- Copy alone: respect scoped PRODUCT.md and DESIGN.md and brand voice.
  Keep content first, labels visible and descriptive, contrast AA and controls
  reachable. Compare before/after `npm run shots -- <paths> --size wide,phone --a11y`
  in both themes (add --auth behind login). Check wraps, clipping, focus,
  accessible names, 44px targets, console and axe. Report gaps.
- Other UI work: [UI rules](.agents/skills/frugal/references/ui.md) and the
  applicable design workflow. Storage or tags require privacy.md Cookies and
  consent, invitations require Access gate. For bindings read bindings.md.

## Template releases (template work only)

Keep template changes generic. Never run npm run configure here, replace
wrangler.jsonc placeholders or introduce real IDs. Report unexpected IDs.
CI checks the placeholders, including the demo D1 and KV IDs. Merging to
main tags the release.

Every template change bumps frugal.json and adds a site-owner section
`## [<version>] - <date>` to CHANGELOG.md. Patch fixes/docs, minor features,
major required site changes. Name manual steps including new vars and backfills.

## All repositories

Keep kits/index.ts generated. For kits read docs/kits.md Layout and the
applicable section before editing. Upgrades omit drizzle/, kits/, CHANGELOG.md, frugal.json and design/brand.md.
Sites apply the three-way release merge with npm run template -- upgrade
and generate their own migrations. Document any manual migration step.
See docs/template-versions.md for upgrade work.

## Safety

- Never commit credentials or .dev.vars. JWT_SECRET is a runtime Cloudflare
  Secret, never a var, Build variable or fallback. Keep requireSecrets.
  RP_ID, ORIGIN and MCP_SERVER_URL must match deployment. No email or SMS bodies
  in logs outside localhost. Report security issues per SECURITY.md.
- Guard routes and authorize each row. Scope reads and writes by owner in SQL
  before loading. Never expose raw users. Await revocations.
  BOOTSTRAP_ADMIN_EMAIL grants admin only on registration while no admin exists.
  Redirect query inputs only via safeNextPath.
  List all cookies/storage and enforce consent before optional storage or tags
  (frugal references/privacy.md).
- Soft-delete via deletedAt, filter with isNull, use .returning() and report
  zero matches. db.batch() only for single-table selects. D1 misreads joined
  columns, use Promise.all for joins. Seed summaries from the canonical parent
  and left join so empty members survive.
- Derive Zod from Drizzle with drizzle-zod. Use @server/lib/validator.
  After worker/schema/ or wrangler.jsonc changes run npm run gen. Commit
  generated migrations unchanged. D1 is forward-only, fix forward.
- Regenerate package-lock.json only with npm install --package-lock-only.
  Check cross-platform binaries such as node_modules/@tailwindcss/oxide-darwin-arm64
  remain or Cloudflare clean-install can fail.
