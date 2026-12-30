import { expect, it } from "vitest";
import app from "../worker/app";
import { notesExample } from "../worker/notes-example";
import { installedKits } from "../scripts/lib/kit";
import { shotPages } from "../scripts/lib/shot-pages";
import example from "./fixtures/kits/example/kit.json";

it("covers mounted page GETs in the design inventory", () => {
  const excluded = new Set([
    "/robots.txt",
    "/sitemap.xml",
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/*",
    "/a/:token", // invitation redirect
    "/dev",
    "/dev/json",
    "/examples/:site?", // development only
  ]);
  const kits = installedKits({ root: process.cwd() });
  for (const kit of kits) for (const path of kit.nonPageGets ?? []) excluded.add(path);
  const routes = new Set(
    app.routes
      .filter(
        ({ method, path }) => method === "GET" && !path.startsWith("/api/") && !excluded.has(path),
      )
      .map(({ path }) => path),
  );
  routes.add("/missing-page"); // Unmatched request exercises the real 404.
  const inventory = shotPages(notesExample.enabled, false, kits);
  expect(inventory.map((page) => page.route).sort()).toEqual([...routes].sort());
});

it.each([true, false])("uses the configured access gate status (%s) and kit pages", (enabled) => {
  const pages = shotPages(false, enabled, [example]);
  expect(pages.find((page) => page.route === "/admin/access")?.status).toBe(enabled ? 200 : 404);
  expect(pages).toContainEqual(expect.objectContaining({ route: "/example", role: "user" }));
});
