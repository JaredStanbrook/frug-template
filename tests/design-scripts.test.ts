import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

import {
  ALL_TAGS,
  cssBlock,
  parseDevVars,
  readFrontMatter,
  replaceGenerated,
  slug,
  staticRoutes,
  themeTokens,
  toOklch,
  wranglerVar,
  writeFrontMatter,
} from "../scripts/lib/design";

/**
 * The design scripts (shots, brand, ref) read the site's own source rather
 * than a config of their own, so a change to index.css or seo.ts reaches them
 * without anyone remembering. These tests read the real files, so a reshaped
 * file that the regexes no longer match fails here, not silently in a script.
 */

const read = (file: string) => readFileSync(file, "utf8");

describe("design script helpers", () => {
  it("reads light and dark tokens from worker/index.css", () => {
    const { light, dark } = themeTokens(read("worker/index.css"));
    for (const name of ["background", "foreground", "primary", "border", "radius"]) {
      expect(light[name], `--${name} on :root`).toBeTruthy();
    }
    expect(dark.background).toBeTruthy();
    expect(dark.background).not.toEqual(light.background);
    // Comments are stripped and multi-line values collapsed.
    expect(light.background).not.toContain("/*");
    expect(light["font-sans"]).not.toContain("\n");
  });

  it("matches braces, so a nested block does not end :root early", () => {
    const css = ":root {\n  --a: 1;\n  @media (x) { --b: 2; }\n  --c: 3;\n}\n.dark { --a: 9; }";
    expect(cssBlock(css, ":root")).toContain("--c: 3");
    expect(cssBlock(css, ".dark")).toContain("--a: 9");
  });

  it("finds the public pages in STATIC_ROUTES", () => {
    const routes = staticRoutes(read("worker/routes/seo.ts"));
    expect(routes).toContain("/");
    expect(routes.length).toBeGreaterThan(0);
    expect(routes.every((r) => r.startsWith("/"))).toBe(true);
  });

  it("reads wrangler vars and .dev.vars lines", () => {
    expect(wranglerVar(read("wrangler.jsonc"), "APP_NAME")).toBeTruthy();
    expect(parseDevVars('A=1\n# c\nSHOTS_EMAIL="a@b.c"\n')).toEqual({
      A: "1",
      SHOTS_EMAIL: "a@b.c",
    });
  });

  it("makes file-safe names", () => {
    expect(slug("/")).toBe("home");
    expect(slug("/notes/12?x=1")).toBe("notes-12");
    expect(slug("https://www.example.com/pricing")).toBe("example-com-pricing");
  });

  it("converts computed colours to OKLCH", () => {
    expect(toOklch("rgb(255, 255, 255)")).toBe("oklch(1 0 0)");
    expect(toOklch("rgb(0, 0, 0)")).toBe("oklch(0 0 0)");
    // Reference values for sRGB red: L 0.628, C 0.258, h 29.2.
    expect(toOklch("rgb(255, 0, 0)")).toBe("oklch(0.628 0.258 29.2)");
    expect(toOklch("color(srgb 1 0 0)")).toBe("oklch(0.628 0.258 29.2)");
    expect(toOklch("rgba(0, 0, 0, 0)")).toBeNull();
    expect(toOklch("rgba(255, 255, 255, 0.5)")).toBe("oklch(1 0 0 / 0.5)");
    expect(toOklch("oklch(0.5 0.1 200)")).toBe("oklch(0.5 0.1 200)");
    // What a color-mix() computes to: oklab, here oklch(0.915 0.012 225) at half.
    expect(toOklch("oklab(0.915 -0.00848528 -0.00848528 / 0.5)")).toBe(
      "oklch(0.915 0.012 225 / 0.5)",
    );
  });

  it("round-trips reference front matter", () => {
    const text = writeFrontMatter({ url: "https://x.y", tags: ["footer", "nav"] }, "Take:\n");
    const { data, body } = readFrontMatter(text);
    expect(data).toEqual({ url: "https://x.y", tags: ["footer", "nav"] });
    expect(body).toBe("Take:\n");
  });

  it("replaces only the generated block of brand.md", () => {
    const first = replaceGenerated("# Brand\n\n## Voice\nCalm.\n", "tokens v1");
    expect(first).toContain("## Voice\nCalm.");
    expect(first).toContain("tokens v1");
    const edited = first.replace("Calm.", "Calm and plain.");
    const second = replaceGenerated(edited, "tokens v2");
    expect(second).toContain("Calm and plain.");
    expect(second).toContain("tokens v2");
    expect(second).not.toContain("tokens v1");
  });

  it("has a recipe for every tag the reference library uses", () => {
    const patterns = read(".claude/skills/frugal/references/patterns.md");
    const missing = ALL_TAGS.filter((tag) => !patterns.includes(`### ${tag}\n`));
    expect(missing, "tags in scripts/lib/design.ts with no recipe in patterns.md").toEqual([]);
  });
});
