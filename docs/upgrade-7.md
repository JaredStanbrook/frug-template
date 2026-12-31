# Upgrading to Frug 7

The 7.0.0 release moves from htmx 2 to htmx 4.0.2. Include the security and
error-handling fixes released after 7.0.0 when upgrading to the 7.x line.

## Required security actions

1. **Inventory browser writes.** Search `worker/` and `kits/` for POST, PUT,
   PATCH, DELETE and `all()` handlers. Trace form actions, htmx requests and
   browser RPC calls to them. A route is affected if it uses ambient session
   or consent cookies to change data or state and accepts requests without
   same-origin validation. Check JSON endpoints as well as forms. Bring over
   [the guard](../worker/middleware/browser-write.middleware.ts) and its
   [application mount](../worker/app.tsx), before browser routes and after
   machine protocol routes. Port the exact-origin CORS policy in
   [the Worker entry](../worker/index.ts) if you kept a customized policy.
   From a same-origin browser, verify native forms and htmx/Fetch requests
   succeed. With the same authenticated test fixture, verify that a foreign
   origin, including a sibling subdomain, gets 403 with no mutation.
2. **Scope row writes in the query.** Review routes that take a resource ID
   from the URL or form. If an update, delete or revoke matches by ID alone,
   include the authorized owner or tenant and the active-row condition in
   that same write. Use the result of the mutation to detect a missing row.
   Test with two accounts, including an administrator where the feature is
   private. For copied Notes routes, drop the old `notes.update.any` and
   `notes.delete.any` grants and check direct edit, update and delete with a
   second user. For copied session revocation, pass the authenticated account
   into the [service write](../worker/services/auth.service.ts) as the
   [API handler](../worker/routes/api/auth.ts) does.
3. **Check integration exceptions.** Bearer-authenticated OAuth and MCP
   protocol endpoints keep their own handlers. A public kit machine webhook
   without cookies or browser metadata can keep its own authentication;
   verify the endpoint independently authenticates whatever it accepts.
   Use the exact application origin for scripts calling browser routes.
   Admin invitation links are shared admin resources in the template and
   use the admin route guard. Profile app grants are revoked with the account
   in the provider key. Preserve those authorization boundaries if copied.

No schema migration is needed for these fixes.

## htmx 4 changes

Install the lockfile with `npm ci`, then check your own templates, views,
browser code and kits. Include extra extensions or directories as needed.

```sh
npx htmx.org@4.0.2 upgrade-check --ext .tsx -- worker kits
```

Review explicit inheritance such as `hx-boost:inherited`, the renamed
`hx-ignore` attribute, colon-separated event names and Fetch event details.
Match `HX-Target` as `tag#id`. Use `HX-Request-Type: partial` for a generic
fragment and serve full pages for boost and Back/Forward. Back and Forward
fetch from the server. Recheck custom extensions and out-of-band swap order.
See the [official migration guide](https://four.htmx.org/docs/#upgrade-checker).

A clean checker report cannot verify route headers, response bodies, or
whether an event handler is wired at the right phase. Check validation as
well as success. The project validator returns JSON 400. An intentional
HTML 409 or 422 needs an exact `hx-status` rule. Keep the error toast decision
in [the client entry](../worker/components/main.ts) at `htmx:before:swap`,
after htmx resolves that rule. Generic errors should preserve the current
view and show feedback.

In a browser, try direct routes, boosted links, Back/Forward, native
JavaScript-disabled forms, and partial and out-of-band swaps. Check loading,
keyboard focus, status announcements, icons, scrolling and animations on
first load and after swaps. Run the local screenshot and axe inventory
after checking the interactions.
