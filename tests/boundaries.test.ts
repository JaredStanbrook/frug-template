import { globSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { violations } from "./utils/feature-contract";

it("keeps the Worker on core and feature code within the public contract", () => {
  const files = globSync("worker/**/*.{ts,tsx,mts,cts,js,jsx}")
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => !path.includes("/tests/"));
  expect(
    violations(Object.fromEntries(files.map((path) => [path, readFileSync(path, "utf8")]))),
  ).toEqual([]);
  const entry = readFileSync("worker/index.ts", "utf8");
  expect(entry).toMatch(/^import routes from ["']\.\/core\/app["']/m);
  expect(entry).toMatch(/^worker\.route\(["']\/["'], routes\)/m);
});
