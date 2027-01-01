import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";

import {
  ALL_TAGS,
  cssRules,
  inlineImports,
  parseDevVars,
  readFrontMatter,
  replaceGenerated,
  resolveVar,
  slug,
  staticRoutes,
  themeTokens,
  toOklch,
  wranglerVar,
  writeFrontMatter,
} from "../scripts/lib/design";
import { renameTokens } from "../scripts/migrate/daisyui-names";

/**
 * The design scripts (shots, brand, ref) read the site's own source rather
 * than a config of their own, so a change to index.css or seo.ts reaches them
 * without anyone remembering. These tests read the real files, so a reshaped
 * file that the regexes no longer match fails here, not silently in a script.
 */

const read = (file: string) => readFileSync(file, "utf8");

describe("design script helpers", () => {
  it("reads light and dark tokens from worker/index.css and what it imports", () => {
    // As npm run brand reads them: a site whose tokens point at a design
    // export (`--color-base-100: var(--ground)`) has its values in another file.
    const file = "worker/index.css";
    const css = inlineImports(read(file), file, (path) => (existsSync(path) ? read(path) : null));
    const { light, dark } = themeTokens(css);
    for (const name of [
      "color-base-100",
      "color-base-content",
      "color-primary",
      "color-base-300",
      "radius-field",
    ]) {
      expect(light[name], `--${name} for light`).toBeTruthy();
    }
    const darkScope = { ...light, ...dark };
    expect(resolveVar(darkScope["color-base-100"], darkScope)).not.toEqual(
      resolveVar(light["color-base-100"], light),
    );
    // Comments are stripped and multi-line values collapsed.
    expect(light["color-base-100"]).not.toContain("/*");
    expect(light["font-sans"]).not.toContain("\n");
  });

  it("matches braces, steps into @layer and skips statements", () => {
    const css =
      '@import "tailwindcss";\n:root {\n  --a: 1;\n  @media (x) { --b: 2; }\n  --c: 3;\n}\n' +
      "@layer base { .dark { --a: 9; } }";
    const rules = cssRules(css);
    expect(rules.map((r) => r.selector)).toEqual([":root", ".dark"]);
    expect(rules[0].body).toContain("--c: 3");
    expect(rules[1].body).toContain("--a: 9");
  });

  it("follows var() into a design export's imported tokens", () => {
    // The shape tech-with-jarry has: the export's tokens.css imported as is,
    // with the template's semantic tokens pointed at its variables.
    const files: Record<string, string> = {
      "/site/design/tokens.css":
        ':root, [data-theme="light"] { --ground: #f2f4f0; --ink: #18201c; }\n' +
        '[data-theme="dark"] { --ground: #101412; --ink: #e8ece9; }',
      "/site/worker/index.css":
        '@import "tailwindcss";\n@import "../design/tokens.css" layer(base);\n' +
        ":root { --color-base-100: var(--ground);" +
        " --color-base-200: color-mix(in oklab, var(--ink) 5%, var(--ground));" +
        " --color-primary: var(--missing, oklch(0.5 0.1 200)); --gone: var(--missing); }\n" +
        ".dark { --color-error: red; }",
    };
    const css = inlineImports(files["/site/worker/index.css"], "/site/worker/index.css", (path) =>
      path in files ? files[path] : null,
    );
    expect(css).toContain("#101412");
    expect(css).toContain('@import "tailwindcss"');

    const { light, dark } = themeTokens(css);
    const darkScope = { ...light, ...dark };
    expect(resolveVar(light["color-base-100"], light)).toBe("#f2f4f0");
    expect(resolveVar(darkScope["color-base-100"], darkScope)).toBe("#101412");
    expect(resolveVar(darkScope["color-base-200"], darkScope)).toBe(
      "color-mix(in oklab, #e8ece9 5%, #101412)",
    );
    expect(resolveVar(light["color-primary"], light)).toBe("oklch(0.5 0.1 200)");
    expect(resolveVar(light.gone, light)).toBe("var(--missing)");
    expect(dark["color-error"]).toBe("red");
  });

  it("finds the public pages in STATIC_ROUTES", () => {
    const routes = staticRoutes(read("worker/core/routes/seo.ts"));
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
    const patterns = read(".agents/skills/frugal/references/patterns.md");
    const missing = ALL_TAGS.filter((tag) => !patterns.includes(`### ${tag}\n`));
    expect(missing, "tags in scripts/lib/design.ts with no recipe in patterns.md").toEqual([]);
  });
});

describe("migrating to daisyUI's colour names", () => {
  it("rewrites classes, with their variants and opacity", () => {
    expect(
      renameTokens(
        'class="bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground ' +
          'border-input focus-visible:ring-ring dark:bg-destructive/90 bg-muted-foreground/40"',
      ),
    ).toBe(
      'class="bg-base-100 text-base-content/70 hover:bg-base-300 hover:text-base-content ' +
        'border-base-content/50 focus-visible:ring-primary dark:bg-error/90 bg-base-content/28"',
    );
  });

  it("rewrites var() uses, and leaves new names and definitions alone", () => {
    expect(renameTokens("color: var(--primary-foreground); border: 1px solid var(--line);")).toBe(
      "color: var(--color-primary-content); border: 1px solid color-mix(in oklab, var(--color-base-content) 12%, transparent);",
    );
    expect(renameTokens("color: var(--muted-foreground)")).toBe(
      "color: color-mix(in oklab, var(--color-base-content) 70%, transparent)",
    );
    const untouched =
      '--card: oklch(1 0 0); class="bg-base-100 text-primary border-b bg-cardinal d-card"';
    expect(renameTokens(untouched)).toBe(untouched);
    expect(renameTokens(renameTokens("bg-background border-border"))).toBe(
      "bg-base-200 border-base-content/12",
    );
  });
});
