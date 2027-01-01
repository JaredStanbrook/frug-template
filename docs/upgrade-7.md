# Upgrading to Frug 7

Frug 7.0.0 moves from htmx 2 to htmx 4.0.2. **7.0.3 is the minimum
version containing the combined browser-write and ownership fixes.** Choose
a published 7.x release at or above that minimum. The 7.0.3 changelog entry
records where the fixes landed. [v7.1.2](https://github.com/JaredStanbrook/frug-template/releases/tag/v7.1.2)
is a published target that includes them.

## Upgrade sequence

1. Check `git status --short` and record the starting commit. Preserve pending
   edits in a reviewed commit or use a clean upgrade branch or worktree that
   leaves those edits intact. The upgrader requires a clean worktree.
2. Check the [published releases](https://github.com/JaredStanbrook/frug-template/releases)
   and verify that the target tag exists on the template remote and points to
   the release commit. Run `npm run template` to inspect changes from your
   current pin. If the pin is missing or invalid, identify and pin the actual
   published baseline using [Template versions](template-versions.md#sites-made-before-versioning).

   ```sh
   git ls-remote --exit-code --tags https://github.com/JaredStanbrook/frug-template.git refs/tags/v7.1.2
   npm run template -- upgrade 7.1.2
   ```

3. Substitute your verified target for `7.1.2`. Review the merge, skipped
   paths and changelog. Port applicable fixes into site-owned code and kits.
   Resolve `package.json` and `package-lock.json` together, retaining the
   site's dependencies and adopting the target release's htmx 4 dependency.
   If the lockfile needs regeneration, run `npm install --package-lock-only`.
   Review the resolved htmx version in the lockfile, then run `npm ci`.
4. The upgrade command stages the new `frugal.json` pin even if the merge
   needs conflict resolution. Verify it matches the published target and
   commit it with the integrated changes after the checks below pass. If
   integrating the release manually, run `npm run template -- pin <version>`
   only after applying and verifying the release. Reapply preserved edits
   deliberately and rerun any checks they affect.

## Review equivalent code in the site repository

Do this on entry to 7.x and on upgrades within 7.x, even after a clean
merge. Before merging, read the [release comparison steps](../.agents/skills/frugal/references/template-upgrade.md#compare-the-releases-and-the-site).
For each relevant upstream fix, identify the behavior it protects and search
the whole site for other implementations. Include renamed routes, copied
examples, custom components and installed kits. The upgrader skips `kits/`
and cannot identify features built from a deleted example.

Start with these searches from the site root, then follow the matching
callers to their handlers, schemas, views and tests.

```sh
git grep -nE 'hx-(post|target|swap|sync|status)|HX-(Target|Redirect)' -- '*.ts' '*.tsx' '*.html'
git grep -nE 'zValidator|safeParse|createInsertSchema|clientExtensionResults|z\.string\(\)\.(uuid|datetime)' -- '*.ts' '*.tsx'
```

Use the verified target's diff to decide which changes apply. For example:

- **Auth and forms (7.1.7).** Trace a custom recovery or sign-out form
  with and without JavaScript. Check native POST redirects, targeted 422
  validation responses, focus on errors and duplicate submissions.
- **Inline editors (7.1.7).** A site may have adapted Notes into a product
  editor. If Edit returns the entire row, replace the row with `outerHTML`.
  Test Edit, invalid Save, Cancel and retry. Assert one row with that ID
  remains and a slow Save cannot race Cancel.
- **Zod (7.1.7).** Compare declared and locked versions. Check custom
  schemas for deprecated UUID and datetime methods, duplicated constraints
  and unchecked passkey extensions. Test that forms and tools enforce the
  same limits, preserve checkbox defaults and exclude client-supplied
  ownership fields. Keep site-specific validation and error responses.

After merging, adapt the applicable fixes and add regression tests in the
site's own features. Report each pattern reviewed, the site paths affected,
what changed or why it was already covered or inapplicable, and the checks
run. Leave removed examples removed.

## Required security actions

- **Inventory browser writes.** Trace POST, PUT, PATCH, DELETE and `all()`
  handlers in `worker/` and `kits/` from native forms, htmx and browser RPC.
  Port the [write guard](../worker/core/middleware/browser-write.middleware.ts) and
  [CORS policy](../worker/index.ts) if your app differs. An exact origin
  includes the scheme, host and port. A sibling subdomain or another port
  is a different origin. The guard also accepts a native form with
  `Origin: null` or no Origin when `Sec-Fetch-Site: same-origin` identifies
  it. Foreign origins, other Fetch Metadata values, and requests without
  either form of same-origin evidence are rejected.
- **Keep the browser and machine boundaries explicit.** Mount OAuth
  protocol endpoints and bearer-authenticated MCP ahead of the guard. Keep
  browser OAuth consent and reauthentication behind it. The [template
  mount](../worker/core/app.tsx) uses kit public path prefixes for requests
  without an authenticated user, cookies, Origin or Fetch Metadata. Those
  prefixes also cover ordinary public kit routes and are not a webhook
  registry. In your site, exempt only explicitly identified machine
  webhook methods and paths, with independent endpoint authentication.
  Keep scripted browser-route calls on the app's exact origin.
- **Scope mutations in SQL.** Include the authorized owner or tenant and
  active-row condition in the update, delete or revoke query itself, and
  check whether it matched. Test with two accounts, including an
  administrator for private data. For copied session routes, pass the
  authenticated account into [the revocation write](../worker/core/services/auth.service.ts)
  as [the API handler](../worker/core/routes/api/auth.ts) does. Shared admin
  invitation management retains its admin guard.
- **Clean up obsolete Notes grants.** Notes no longer grants cross-owner
  access to administrators or to holders of `notes.update.any` and
  `notes.delete.any`. In each environment, count exact matches in both
  `role_permissions` and `user_permissions` before removing them. Inventory
  and count configured occurrences too, including effective
  `ROLES_INHERENT`, `PERMISSIONS_AVAILABLE`, `NOTES_USER_PERMISSIONS`, and
  site or kit seed grants. Review the counts, remove the obsolete grants
  and their configured sources, then repeat the counts and verify zero
  matches. For each table, the read-only count takes this form:

  ```sql
  SELECT permission, COUNT(*) FROM role_permissions
  WHERE permission IN ('notes.update.any', 'notes.delete.any')
  GROUP BY permission;
  ```

  Repeat for `user_permissions`. Verify with two accounts that the owner
  can still edit and delete, and that private Notes lookups by another
  account return 404. These fixes require no schema migration. Existing
  grants may still require data cleanup.

## htmx 4 changes

Run the checker from the installed package against your own code. Include
additional view or kit directories and extensions as needed.

```sh
./node_modules/.bin/upgrade-check --ext .tsx -- worker kits
```

The checker flags syntax changes. Verify route headers, response bodies,
event timing, history and custom extensions in the running app. Review
out-of-band swap ordering. See the [official migration guide](https://four.htmx.org/docs/#upgrade-checker).

### Boost, fragments and native forms

htmx 2 inherited boost implicitly. In htmx 4, mark the parent explicitly
and keep per-form opt-outs, such as a native OAuth consent submission:

```html
<!-- htmx 2 -->
<main hx-boost="true">
  <form method="post" action="/authorize" hx-boost="false">…</form>
</main>

<!-- htmx 4 -->
<main hx-boost:inherited="true">
  <form method="post" action="/authorize" hx-boost="false">…</form>
</main>
```

Use `hx-ignore` where htmx 2 used `hx-disable` to ignore a subtree. In htmx
4, `hx-disable` disables controls during a request.

Where htmx 2 supplied `HX-Target: results`, htmx 4 supplies
`HX-Target: div#results`. Append each header your handler inspects to
`Vary` on **both** representations. Use `HX-Request-Type: partial` for
generic fragments, and serve full pages for boost and Back/Forward.
Back and Forward fetch from the server.

```ts
c.header("Vary", "HX-Target, HX-Request-Type", { append: true });
if (c.req.header("HX-Request-Type") === "partial" && c.req.header("HX-Target") === "div#results") {
  return c.html(results);
}
return c.render(page);
```

Keep native `action` and `method` alongside htmx attributes. A plain
successful POST can redirect with 303. On failure, render the full form
for a native submission and the target fragment for htmx.

```html
<form
  action="/items/1"
  method="post"
  hx-post="/items/1"
  hx-target="#edit-panel"
  hx-status:409="swap:innerHTML push:false"
  hx-status:422="swap:innerHTML push:false"
>
  <label for="item-name">Name</label>
  <input id="item-name" name="name" required />
  <button type="submit">Save</button>
</form>
```

### Response events and errors

Change `htmx:afterRequest` and `detail.xhr.responseURL` to
`htmx:after:request` and `detail.ctx.response.raw.url`. The raw object is
a Fetch `Response`; check that it exists before reading it.

```ts
document.addEventListener("htmx:after:request", ({ detail }) => {
  const response = detail.ctx.response?.raw;
  if (response?.ok && new URL(response.url).pathname === "/cookies") {
    window.dispatchEvent(new CustomEvent("cookie-consent"));
  }
});
```

When a swap removes its initiating element, give the response event a stable
target. The template's [toast helper](../worker/core/lib/htmx-helpers.ts) does this:

```http
HX-Trigger: {"toast":{"target":"body","message":"Saved","type":"success"}}
```

Use the template's layout default to keep generic HTTP error responses out
of the DOM. Use exact `hx-status` rules, as in the form above, only where
the endpoint deliberately returns matching HTML.

```html
<meta name="htmx-config" content='{"noSwap":[204,304,"4xx","5xx"]}' />
```

The project validator returns JSON 400. Use a route-specific HTML response
for field errors or conflicts. In the client, make the error decision at
`htmx:before:swap`, after htmx resolves the status rule:

```ts
document.addEventListener("htmx:before:swap", (event) => {
  const { ctx } = event.detail;
  if (ctx.swap !== "none" || !ctx.response || ctx.response.status < 400) return;
  event.preventDefault();
  const trigger = ctx.response.headers.get("HX-Trigger");
  if (trigger?.startsWith("{")) {
    try {
      if (JSON.parse(trigger).toast) return;
    } catch {
      // Malformed response headers still need generic feedback.
    }
  }
  window.dispatchEvent(
    new CustomEvent("toast", {
      detail: { message: "Something went wrong", type: "error" },
    }),
  );
});
```

Port the network error handling alongside this handler from
[the client entry](../worker/core/components/main.ts) when adapting this example.

## Verify locally

Run lint, format, build and tests. Run the browser suite with
`FRUG_BROWSER_TEST=1 npm run test` after building the client and setting up
Playwright and Chromium as described in the
[design commands](../.agents/skills/frugal/references/design.md#commands).

```sh
npm run shots -- --inventory --a11y
npm run shots -- /path-to-changed-page --auth --size wide,phone --a11y
```

Start local dev at `http://localhost:3000` with local migrations applied
and test-only secrets and bindings. Use two synthetic password accounts
without MFA. Set `SHOTS_EMAIL` and `SHOTS_PASSWORD` for the admin,
`SHOTS_USER_EMAIL` and `SHOTS_USER_PASSWORD` for the member,
`SHOTS_USER_ID` for that member, and `SHOTS_NOTE_ID` for a note they own
when Notes is installed. Supply any kit fixtures. For targeted screenshots
omit `--auth` for public pages and use credentials for an account that can
reach the target page. See [local verification](agents.md#local-verification)
and the [screenshot checklist](../.agents/skills/frugal/references/design.md#the-checklist).

- **Validation:** JSON 400 leaves content in place and shows feedback.
  Intentional HTML 409/422 swaps only into its configured target, preserves
  submitted values where relevant, and avoids a second generic toast.
- **Origin checks:** a foreign preflight on a browser route can return 204
  but must omit `Access-Control-Allow-Origin` for that origin. A foreign
  authenticated write itself returns 403 and leaves data unchanged. Verify
  both checks with a foreign origin and a sibling subdomain. Verify that a
  same-origin native form and htmx/Fetch write still succeed for the owner.
- **Browser behavior:** exercise direct visits, boost, Back/Forward,
  JavaScript-disabled submission and partial/out-of-band swaps. Check
  loading, keyboard focus, announcements, icons, scrolling and motion
  on first load and after swaps. Review screenshots and axe diagnostics
  in both themes and viewport sizes.
