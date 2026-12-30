import { expect, it } from "vitest";
import { checkout, DEMO } from "../scripts/lib/checkout";
import { template } from "../frugal.json";

const demo = JSON.stringify({ database_id: DEMO.d1Id, id: DEMO.kvId });
const fork = "https://github.com/another-owner/frug-template.git";

it.each([
  template,
  template + ".git",
  "git@github.com:JaredStanbrook/frug-template.git",
  "ssh://git@github.com/jaredstanbrook/frug-template/",
])("recognises %s", (origin) => {
  expect(checkout(origin, template, demo)).toBe("template");
  expect(checkout(origin, template, '{"id":"unexpected"}')).toBe("unexpected template IDs");
});

it.each([
  fork,
  "https://other.example/JaredStanbrook/frug-template",
  "git@github.com:team/site.git",
])("checks placeholders for %s", (origin) => {
  for (const value of Object.values(DEMO))
    expect(checkout(origin, template, JSON.stringify({ value }))).toBe("setup");
  expect(
    checkout(origin, template, '// frug-app\n{"url":"https://site.test"} /* change-me */'),
  ).toBe("site");
});

it.each(["", "/local/project", "invalid"])("asks for an unclear origin %s", (origin) => {
  expect(checkout(origin, template, demo)).toBe("ask");
});
