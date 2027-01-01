import { it, expect, vi } from "vitest";
vi.mock("../kits/index", () => ({ KITS: [] }));
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sites } from "../examples/sites";
import { createTestApp, get } from "./utils/uiApp";
it("serves the example sites under the dev server, without the site chrome", async () => {
  const testApp = createTestApp(null);

  expect((await get(testApp, "/examples")).status).toBe(200);
  for (const site of sites) {
    const res = await get(testApp, `/examples/${site.slug}`);
    expect(res.status, site.slug).toBe(200);
    const body = await res.text();
    expect(body, site.slug).toContain(`data-example="${site.slug}"`);
    // Standalone: the template's own header and footer stay out.
    expect(body, site.slug).not.toContain("mobile-menu-toggle");
    expect(body, site.slug).not.toContain('id="mobile-menu"');
  }
  expect((await get(testApp, "/examples/nope")).status).toBe(404);
});

it("lists every example section component in examples/README.md", () => {
  const root = new URL("../examples/", import.meta.url).pathname;
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const dir = join(root, "components/sections");
  for (const tag of readdirSync(dir)) {
    for (const file of readdirSync(join(dir, tag))) {
      expect(readme, `${tag}/${file}`).toContain(`\`${file.replace(/\.tsx$/, "")}\``);
    }
  }
});
