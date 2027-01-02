# Upgrade to Frugal 9

Start with a clean branch. Check out the tagged Frugal release separately.
Run the following from the site so the new updater checks the Worker first.

```sh
node ../frug-template/scripts/template.ts upgrade 9.0.0 --from ../frug-template
```

Check installed kits support 9.x before upgrading. Run npm run kit doctor.
Stock sites keep their defaults. Review the generated changes and exercise
login, profile and admin analytics through worker/index.ts.

## Custom entry points

Inventory the current URLs, guards, views and kit policy. Capture Worker tests
before switching. The updater checks for these canonical lines in worker/index.ts.
Equivalent aliases and formatting may require adjustment.

```ts
import routes from "./core/app";
worker.route("/", routes);
```

Commit that switch locally before running the upgrade. Keep the old router
available for comparison. Do not ship the intermediate commit. Before merging
the branch, adapt the newly installed files together.

- In worker/site/router.ts set gateSettings only for legacy gate values or owner
  defaults. Enable strictBrowserWrites to require same-origin writes even for
  public kit hooks.
- An invitationAnalytics handler receives an authorized owner ID for GET
  /admin/analytics. Scope all reads to that ID. Traffic moves to /admin/traffic.
  Update view links accordingly. Keep admin feature routes in adminRoutes.
- Keep named pages in siteRoutes and put broad slug routes in fallbackRoutes.
- Re-export custom views and copy from worker/site/presentation.ts. Keep profile
  registrations. Point test helpers at the core app.

Test roles, invitation expiry and revocation, reserved paths, browser writes
and site URLs through the Worker. Remove the unused router after parity.
Run lint, format, build and test. Ship as one change. Roll back by reverting
the entire upgrade including the pin, entry point and registrations together.
No schema or environment change is required.
