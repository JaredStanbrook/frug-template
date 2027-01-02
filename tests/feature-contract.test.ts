import { expect, it } from "vitest";
import { violations } from "./utils/feature-contract";

it("follows local re-exports and rejects framework internals, duplicate routers and accidental persistence", () => {
  const files = {
    "worker/features/a/service.ts":
      'import "../../site/helper"; import { Context } from "hono"; import "./views/card"',
    "worker/features/a/views/card.tsx": "export {}",
    "worker/site/helper.ts": 'export * from "../features/b/private"',
    "worker/features/b/private.ts": 'import {Auth} from "@server/services/auth.service";',
    "worker/features/b/routes.ts": "export const run = (db:any) => db.select();",
    "worker/site/app.tsx": 'import {requireRole} from "@server/middleware/guard.middleware";',
  };
  const errors = violations(files).join("\n");
  for (const message of [
    "another feature",
    "HTTP",
    "views",
    "auth.service",
    "persistence",
    "site/app",
  ])
    expect(errors).toContain(message);
});

it("keeps raw users, kit registries and privileged gate operations private", () => {
  const files = {
    "worker/features/x/service.ts":
      'import { users } from "@server/schema/auth.schema"; import { kits } from "@server/kits"; import { openLink } from "@server/services/access-gate.service";',
  };
  expect(violations(files)).toHaveLength(3);
});
