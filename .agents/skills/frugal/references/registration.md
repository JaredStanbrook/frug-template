# Registration checklist

Follow worker/schema/note.schema.ts and examples/notes-demo if present.
After kit installation use the nearest active feature instead.
Check only applicable entries.

- Table with ownershipColumns, deletedAt, derived Zod validators and exported
  inferred types. Follow root migration rules.
- Mount in worker/app.tsx. Keep seoRoute and /dev before globalRenderer,
  gated routes after accessGate, admin routes on the role-guarded admin sub-app.
  Unmatched requests fall through to ASSETS then 404.
- Add menuConfig in worker/views/components/NavBar.tsx for intended roles,
  PERMISSIONS_AVAILABLE and ROLES_INHERENT in wrangler.jsonc,
  Resource in worker/services/access.service.ts and inspector table in worker/routes/dev.tsx.
- Register page GETs in scripts/lib/shot-pages.ts (kit pages in kit.json).
  Add paths and guard cases in tests/ui-pages.test.ts. For query tests see [query tests](backend.md#testing).
- Public or indexability changes require [Every public page](seo.md#every-public-page) through [Traps](seo.md#traps-that-produce-no-error)
  (metadata, headings, links, sitemap and exclusions). Read the specific extension
  heading for redirects, 404, share images, structured data, caching, JS or fonts.
  For a public launch or audit follow [Auditing a site](seo.md#auditing-a-site) through [Content and links](seo.md#content-and-links).
- Register browser elements in worker/components/main.ts per its nested instructions.
  For agent access follow mcp.md in order. For kit boundaries use docs/kits.md Layout.
