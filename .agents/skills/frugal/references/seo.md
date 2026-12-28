# Search and sharing (SEO)

Read the per-page checklist for routes, relevant traps before changing built-ins
and the audit sections for a public launch.

## Contents

- [What is built in](#what-is-built-in)
- [Every public page](#every-public-page)
- [Titles and descriptions](#titles-and-descriptions)
- [Headings](#headings)
- [Canonicals, parameters and the sitemap](#canonicals-parameters-and-the-sitemap)
- [Traps that produce no error](#traps-that-produce-no-error)
- [Using and extending the built-in pieces](#using-and-extending-the-built-in-pieces)
  - [One URL per page](#one-url-per-page)
  - [The 404 page](#the-404-page)
  - [The share image](#the-share-image)
  - [Structured data](#structured-data)
  - [Caching](#caching)
  - [Keeping JavaScript off public pages](#keeping-javascript-off-public-pages)
  - [Fonts](#fonts)
- [Auditing a site](#auditing-a-site)
- [Owner actions that code cannot do](#owner-actions-that-code-cannot-do)
- [Content and links](#content-and-links)

## What is built in

Server rendering is the hard half. A crawler gets complete HTML with no
JavaScript step, links are plain `<a href>` (HTMX's `hx-boost` enhances them
without replacing them), and pages return real status codes. Don't add
prerendering or "SSR for SEO": it's already the architecture.

| Piece | Where | What it does |
| --- | --- | --- |
| Metadata | `worker/lib/seo.ts`, `renderer.middleware.tsx`, `Layout.tsx` | `<title>` as `"{title} · {APP_NAME}"`; a self-referencing canonical from `ORIGIN` (never the request host, and the query dropped); Open Graph and Twitter tags; `<html lang>` from `APP_LOCALE` |
| `noindex` defaults | `seo.ts` → `NOINDEX_PATHS` | All paths in that constant (including recovery and verification), plus URLs with queries |
| `robots.txt` | `worker/routes/seo.ts` | Ungated production excludes NOINDEX_PATHS and names the sitemap. Whole-site gate (sitemap 404) or nonproduction: `Disallow: /` |
| `sitemap.xml` | `worker/routes/seo.ts` | `STATIC_ROUTES`, plus database-backed URLs queried in the handler |
| One URL per page | `worker/middleware/canonical-url.middleware.ts` | HTTP → HTTPS and trailing slash → none, both 301s, plus HSTS |
| 404 page | `worker/views/pages/NotFound.tsx` | A real page with status 404 and `noindex`, for any missed page request |
| JSON-LD | `jsonLd` on `c.render`; builders in `worker/lib/structured-data.ts` | Escaped `<script type="application/ld+json">`; the home page emits `WebSite` |
| Share image | `APP_OG_IMAGE`; `scripts/og-image.mjs` | A default `og:image` for every page, generated from the site's own name, tagline, colours and logo |
| Caching | `public/_headers`; `CF_VERSION_METADATA` binding; `worker/lib/asset-version.ts` | `main.css` and the lazy chunks are cached for a year, and each deploy gets new URLs |
| Lean public pages | `ISLANDS` in `worker/components/main.ts` | Sign-in and profile components load only on pages that render them (−41% JS on other pages) |

The home page's title is `"{APP_TAGLINE} · {APP_NAME}"` and its description is
the tagline. That's a sensible default for the template, but a real site
should write both for its home page.

## Every public page

- Set title and description in c.render(view, { title, description }) for
  each public page, including home. Defaults append APP_NAME to the title,
  use APP_TAGLINE for missing copy and derive Open Graph, Twitter and language.
- Link from role-appropriate menuConfig, footer or descriptive contextual text.
  Avoid orphan pages and generic “click here”. Give images width and height,
  meaningful alt or empty alt for decoration. Add route render tests.
- Check the sections below. See What is built in for code locations.

## Titles and descriptions

Use unique natural search terms per page without stuffing or boilerplate.
Name the subject in about 60 characters including suffix. Describe content
and audience in 70–155 characters without unsupported claims. Derive numbers
from the same data and locale/currency formatting as the page. Add render
checks for uniqueness, title ≤65 and description 70–160.

## Headings

Follow worker/views/AGENTS.md. Use h2 for sections, h3 beneath them.
Use classes for size, never heading levels for styling.

## Canonicals, parameters and the sitemap

- Default canonical is ORIGIN plus path without query. Override only for
  genuine duplicates. NOINDEX_PATHS and queries default to noindex. Keep it
  for search and pagination. Set noindex: false for purely visual parameters
  to consolidate on the bare URL.
- Add static pages to STATIC_ROUTES in worker/routes/seo.ts and query dynamic
  URLs there. Only canonical indexable public HTTPS URLs, never redirects,
  guarded or noindex pages. Whole-site access gates disallow all crawling
  and return sitemap 404. Nonproduction robots disallows everything.
- Split beyond 50,000 URLs with a sitemap index. Use real lastmod only,
  never build dates. Skip changefreq and priority.

## Traps that produce no error

- Preserve HTTP and trailing slash redirects, owner Always Use HTTPS and
  page-only rendered 404s. Use CF-Visitor for scheme, since Wrangler rewrites
  the host and local HTTP can loop.
- Wrangler bundles worker/index.ts itself. Use runtime CF_VERSION_METADATA
  for main.css with a per-isolate fallback, never a constant or Vite define.
  Keep client.js unversioned and revalidating. Lazy chunks import its exact
  URL and a second URL double-registers elements.
- Derive JSON-LD only from visible content. Use Layout's jsonLdScript to
  escape < and prevent closing the script tag. Pass image paths to resolveMeta
  for absolute OG URLs against ORIGIN. Ignore Cloudflare /cdn-cgi/ crawler decoys.

## Using and extending the built-in pieces

### One URL per page

`canonicalUrl` is mounted in `worker/index.ts` before the secrets check, since
a redirect needs neither config nor the database:

- **HTTPS redirect:** applies only to `ORIGIN`'s host when `ORIGIN` is HTTPS,
  so `*.workers.dev` previews and localhost are untouched.
- **Trailing-slash redirect:** applies only to `GET` and `HEAD`, because a
  redirected POST would lose its body.
- **Both are 301s:** the moves are permanent, and a permanent redirect passes a
  link's value on to the canonical URL.

If a URL ever genuinely moves, add a 301 from the old path. Don't leave it
returning 404, and don't 302 it.

### The 404 page

`renderNotFound(c)` renders `NotFoundPage` inside the layout with status 404
and `noindex`. `worker.notFound` uses it only when the asset layer also misses
**and** the request is a `GET` that accepts HTML; a missing file or an API call
keeps its plain 404.

**Replace its single "Back to the home page" link with the site's main pages.**
Keep the 404 status: a "not found" page that returns 200 is a soft 404, and
search engines treat it as thin content.

### The share image

`APP_OG_IMAGE` (empty by default) is the `og:image` for every page that doesn't
pass its own `image`. It's empty so no site ships the template's image. To set
it:

```bash
npm i -D playwright   # or: CHROMIUM_PATH=/opt/pw-browsers/chromium
node scripts/og-image.mjs          # writes public/og.png (1200×630)
# then in wrangler.jsonc: "APP_OG_IMAGE": "/og.png"
```

The script reads `APP_NAME`, `APP_TAGLINE`, the light-theme colour tokens and
`public/favicon.svg`, so the image matches the brand. Re-run it when any of
those change. 1200×630 is the size Facebook, LinkedIn, Slack and X all show
uncropped. A page with its own image passes `image: "/path.png"` on
`c.render`.

### Structured data

Pass `jsonLd: [...]` on `c.render`. `worker/lib/structured-data.ts` has the
builders that fit any site (`websiteSchema`, `faqSchema`). Add your own there,
**only for what the page visibly says**:

| Type | Where | Notes |
| --- | --- | --- |
| `WebSite` | Home only (built in) | `name`, `url`, `inLanguage` |
| `Organization` **or** `Person` | As the publisher | Whichever is the legal owner. A sole trader is a `Person`; don't invent a company |
| `SoftwareApplication` | Home or product page | `offers.price` = what the page says (`"0"` for free); `operatingSystem`, `downloadUrl`, `applicationCategory` |
| `Product` + `Offer` | Only for something bought at a listed price | Not for quoted or "contact us" pricing |
| `FAQPage` | A page with a visible Q&A list | `faqSchema(sameArrayThePageRenders)`. Google now shows FAQ rich results only for government and health sites, but other engines use it |
| `Article` / `BlogPosting` | Dated posts | Real `author`, `datePublished`, `dateModified` |
| `BreadcrumbList` | Sites two or more levels deep | Pointless on a flat site |
| `LocalBusiness` | A real physical location | Never for an online-only product |

**Never** add `aggregateRating` or `review` without real ones. Google shows
software rich results only when one of them exists, so honest markup won't
earn stars until real reviews exist, and that's the correct outcome.

Test it the way `tests/seo-site.test.ts` does: parse every
`application/ld+json` block on the rendered page, assert the types, and assert
there's no rating. For an FAQ, assert every marked-up question appears in the
page HTML. After deploying, run the URL through Google's Rich Results Test.

### Caching

`public/_headers` sets a year-long `immutable` cache on `/static/main.css` and
`/static/chunks/*`, and a day on `/og.png` and the favicon. That's safe because
their URLs change when their content does:

- **`main.css`** gets `?v={deployment id}` from the `CF_VERSION_METADATA`
  binding (`assetVersion(c)` in `worker/lib/asset-version.ts`), so each deploy
  asks for a new URL.
- **Chunks** are named `static/chunks/[name]-[hash].js` (`chunkFileNames` in
  `vite.config.ts`).
- **`client.js`** is deliberately absent and revalidates (see the traps).

If you add **self-hosted fonts**, add `/fonts/*` to `_headers` with the same
year-long cache. That's safe only if a changed font gets a new file name.

`wrangler dev` reads `_headers` like production, so `npm run preview` then
`curl -sI localhost:8787/static/main.css?v=… | grep -i cache-control` shows the
real value.

### Keeping JavaScript off public pages

`ISLANDS` in `worker/components/main.ts` maps each custom-element tag to a
dynamic import. `loadIslands()` runs on `DOMContentLoaded` and after every HTMX
swap, and imports a module only when its tag is on the page. The element then
upgrades itself. This keeps the WebAuthn client, the QR-code library and the
auth and profile components (41% of the bundle) off every page that doesn't
use them.

**A new client component:** import it at the top of `main.ts` if most pages
render it (like the theme, the toaster and the nav menu). Add one `ISLANDS`
entry per tag it defines if only a few pages do. Then check in a browser that
the page using it defines the element with no console errors, and that a page
not using it requests only `client.js`.

### Fonts

The template uses system font stacks, which is the fastest possible choice:
nothing to download, nothing to preload, no layout shift. If a site adds a web
font:
- self-host it with `@font-face` and `font-display: swap`, never a font CDN;
- cache it (see [Caching](#caching));
- preload the face the H1 uses, since the H1 is usually the LCP element. Preload
  two faces at most, because preloading everything delays the stylesheet:

```html
<link rel="preload" href="/fonts/<display-face>.woff2" as="font" type="font/woff2" crossorigin />
```

## Auditing a site

**Crawl it the way a search engine sees it:** server HTML with JavaScript off.
Fetch each URL with `fetch()`, then parse it with Playwright's
`page.setContent(html)` in a `javaScriptEnabled: false` context. That avoids
navigating, which also sidesteps a sandbox proxy's certificate (or pass
`ignoreHTTPSErrors: true`).

Start from `/` plus every `<loc>` in `/sitemap.xml`, follow same-origin links,
and exclude `/cdn-cgi/`. For each page record:
- status, redirect target and `X-Robots-Tag`;
- `<title>`, meta description, canonical and meta robots;
- the H1–H3 outline;
- word count of `<main>`;
- `og:*` tags, JSON-LD blocks, `<img>` alt, width and height;
- links in and out.

Then flag:
- missing or duplicate titles, and descriptions over 160 characters;
- anything other than exactly one H1, and skipped heading levels;
- canonicals that point elsewhere or to a non-200;
- `noindex` pages in the sitemap;
- pages with no inbound links;
- broken links.

**Probe the variants by hand:** `http://`, `www.`, a trailing slash, upper
case, `?utm_source=x`, `/index.html` and a nonsense path. Each should be a 301
to the canonical, a 404 (the real page, for a browser), or the same page with a
canonical back.

**Verify on the real runtime.** Run `npm run preview` (or `wrangler dev` after
a build; it needs `JWT_SECRET` in `.dev.vars` and `npm run migrate:local`). It's
the same bundling and asset layer as `wrangler deploy`, so it catches what the
Vite dev server and unit tests can't: `_headers`, runtime bindings, asset
routing, and redirect behaviour.

**Measure Core Web Vitals under throttling:** Playwright with a CDP session,
`Network.emulateNetworkConditions` (~150 ms latency, 1.6 Mbps) and
`Emulation.setCPUThrottlingRate` at 4. Read LCP and CLS from a
`PerformanceObserver` added via `addInitScript`, and list render-blocking
resources from `performance.getEntriesByType("resource")`. Targets: LCP under
2.5 s, CLS under 0.1. A template site should manage CLS 0, with `main.css` as
the only render-blocking resource.

**Check mobile at 360 px:** no horizontal overflow (`scrollWidth` equals
`clientWidth`); interactive targets of at least 24 px, or `h-11` (44 px) for
primary controls; body text of at least 12 px; the same content as desktop.

## Owner actions that code cannot do

Tell the owner exactly these. Never claim any of them is done unless you did
it:

1. **Cloudflare → SSL/TLS → Edge Certificates → Always Use HTTPS.** It redirects
   at the edge, before the Worker runs. The middleware stays as the backstop.
2. **Google Search Console:** add a **Domain** property. It covers HTTP, HTTPS
   and subdomains. Google gives a TXT record: in Cloudflare → DNS → Records, add
   Type TXT, Name `@`, Google's value, then click Verify. Then Sitemaps → submit
   `https://<domain>/sitemap.xml`.
3. **Bing Webmaster Tools:** import the property from Search Console. Bing's
   index also feeds DuckDuckGo and several AI search tools.
4. **Analytics:** Cloudflare's zone analytics counts requests server-side with
   no script or cookie, and Search Console covers search performance. Adding a
   client-side tracker changes what a privacy notice must say, so update that
   first.
5. After deploying, run the home page through the **Rich Results Test**, and
   share one URL in Slack or LinkedIn to see the preview card.

## Content and links

Technical SEO only removes obstacles. What ranks is a page that fully answers
its searcher's question.

- **Satisfy the intent, don't pad for keywords.** Use the words a searcher uses
  where they fit. Never add paragraphs, near-duplicate pages or hidden text to
  "target" a phrase: it's spam, and search engines treat it as such.
- **A thin page usually means missing substance, not missing words.** Add what
  the reader needs (a worked example, requirements, a comparison), or accept
  that a utility page such as a contact or bug-report form is short.
- **Two pages chasing the same query compete.** Give each page one job, and
  link between related pages instead.
- **Supporting content earns its place** only when there's something real to
  say: a guide to the core use case, setup documentation, release notes with
  their own URLs.
- **Links from other sites** come from being worth linking to: launch posts
  (Show HN, Product Hunt), relevant directories, the ecosystems the product is
  built on, genuinely useful write-ups, and helpful answers in communities that
  allow them. Never buy links, join link networks or PBNs, or automate outreach.
