/**
 * Pure helpers shared by the design scripts (shots, brand, ref). Nothing here
 * touches a browser or the file system (inlineImports takes a loader), so
 * tests/design-scripts.test.ts can check each one without Playwright.
 */

import { dirname, join } from "node:path";

export type Tokens = Record<string, string>;

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/**
 * Every rule in a stylesheet as `{ selector, body }`, in source order, with
 * braces matched. Rules inside `@layer` blocks are included; statements such
 * as `@import` and `@custom-variant` are skipped.
 */
export function cssRules(css: string): { selector: string; body: string }[] {
  const rules: { selector: string; body: string }[] = [];
  const text = stripComments(css);
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === ";") start = i + 1;
    else if (text[i] === "{") {
      const selector = text.slice(start, i).trim();
      let depth = 0;
      let end = i;
      for (; end < text.length; end++) {
        if (text[end] === "{") depth++;
        else if (text[end] === "}" && --depth === 0) break;
      }
      const body = text.slice(i + 1, end);
      if (selector.startsWith("@layer")) rules.push(...cssRules(body));
      else rules.push({ selector, body });
      i = end;
      start = end + 1;
    }
  }
  return rules;
}

/** Every `--name: value;` in a block, comments stripped, whitespace collapsed. */
export function parseTokens(block: string): Tokens {
  const tokens: Tokens = {};
  for (const m of stripComments(block).matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) {
    tokens[m[1]] = m[2].replace(/\s+/g, " ").trim();
  }
  return tokens;
}

// The selectors a theme's tokens sit on: the template's `:root` and `.dark`,
// and the `[data-theme]` pair design-tool exports use.
const LIGHT = /^(:root|html|\.light|\[data-theme=["']?light["']?\])$/;
const DARK = /^(:root|html)?(\.dark|\[data-theme=["']?dark["']?\])$/;
const every = (selector: string, re: RegExp) =>
  selector.split(",").every((part) => re.test(part.trim()));

/**
 * Light and dark tokens, as written: every light rule merged in source order
 * (later wins, as in the cascade), then every dark one. Pass CSS with its
 * imports inlined (`inlineImports`) so tokens a design export defines count.
 */
export function themeTokens(css: string): { light: Tokens; dark: Tokens } {
  const light: Tokens = {};
  const dark: Tokens = {};
  for (const { selector, body } of cssRules(css)) {
    if (every(selector, DARK)) Object.assign(dark, parseTokens(body));
    else if (every(selector, LIGHT)) Object.assign(light, parseTokens(body));
  }
  return { light, dark };
}

/**
 * `css` with each local `@import "./x.css" …;` replaced by that file's text,
 * itself inlined, so the tokens it defines are read too. Package imports such
 * as `@import "tailwindcss"` stay as they are. `load` returns a file's text,
 * or null when it is missing.
 */
export function inlineImports(
  css: string,
  file: string,
  load: (path: string) => string | null,
  seen = new Set([file]),
): string {
  return css.replace(/@import\s+(?:url\()?["'](\.{1,2}\/[^"']+)["']\)?[^;]*;/g, (all, rel) => {
    const path = join(dirname(file), rel);
    if (seen.has(path)) return "";
    seen.add(path);
    const text = load(path);
    return text === null ? all : inlineImports(text, path, load, seen);
  });
}

/**
 * A token's value with every `var(--x)` replaced by what `--x` holds in
 * `scope`, or by the var's fallback when `--x` is not set. Unknown names
 * without a fallback stay as written.
 */
export function resolveVar(value: string, scope: Tokens, depth = 0): string {
  if (depth > 8) return value;
  let out = "";
  let from = 0;
  for (let at = value.indexOf("var("); at !== -1; at = value.indexOf("var(", from)) {
    // Find the var's closing paren and its first top-level comma.
    let level = 0;
    let end = at + 3;
    let comma = -1;
    for (; end < value.length; end++) {
      if (value[end] === "(") level++;
      else if (value[end] === ")" && --level === 0) break;
      else if (value[end] === "," && level === 1 && comma === -1) comma = end;
    }
    const name = value
      .slice(at + 4, comma === -1 ? end : comma)
      .trim()
      .replace(/^--/, "");
    const found = scope[name] ?? (comma === -1 ? undefined : value.slice(comma + 1, end).trim());
    out +=
      value.slice(from, at) +
      (found === undefined ? value.slice(at, end + 1) : resolveVar(found, scope, depth + 1));
    from = end + 1;
  }
  return out + value.slice(from);
}

/** The paths in `STATIC_ROUTES` (worker/core/routes/seo.ts): the public pages. */
export function staticRoutes(seoSource: string): string[] {
  const list = seoSource.match(/STATIC_ROUTES[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "";
  return [...list.matchAll(/loc:\s*["'`]([^"'`]+)["'`]/g)].map((m) => m[1]);
}

/** A `"KEY": "value"` var from wrangler.jsonc, as scripts/og-image.mjs reads it. */
export function wranglerVar(wrangler: string, key: string): string {
  return wrangler.match(new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`))?.[1] ?? "";
}

/** KEY=value lines from .dev.vars; quotes around a value are dropped. */
export function parseDevVars(text: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) vars[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
  }
  return vars;
}

/** A file-name-safe name for a path or URL: "/" is "home". */
export function slug(pathOrUrl: string): string {
  const s = pathOrUrl
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/[?#].*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || "home";
}

/** sRGB (0–255 channels) to OKLCH, by Björn Ottosson's OKLab matrices. */
export function rgbToOklch(r: number, g: number, b: number): { l: number; c: number; h: number } {
  const lin = (v: number) => {
    const x = v / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l_ = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m_ = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s_ = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const Bk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const c = Math.hypot(A, Bk);
  const h = c < 1e-4 ? 0 : ((Math.atan2(Bk, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

const round = (n: number, places: number) => Number(n.toFixed(places));

/**
 * A computed CSS colour as an `oklch(...)` string the theme can use, or null
 * for a transparent or unreadable one. Browsers report `rgb()`/`rgba()`, or
 * keep `oklch()`/`color(srgb …)` when the page wrote its colours that way.
 */
export function toOklch(color: string): string | null {
  const v = color.trim();
  if (v.startsWith("oklch(")) return v;
  // color-mix() and relative colours come back as oklab(): same space, polar form.
  const lab = v.match(/^oklab\(([^)]+)\)$/);
  if (lab) {
    const [L, a, b, alphaPart] = lab[1]
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    if ([L, a, b].some(Number.isNaN) || alphaPart === 0) return null;
    const c = Math.hypot(a, b);
    const h = c < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    const base = `${round(L, 3)} ${round(c, 3)} ${round(h, 1)}`;
    return alphaPart !== undefined && alphaPart < 1
      ? `oklch(${base} / ${round(alphaPart, 2)})`
      : `oklch(${base})`;
  }
  let rgb: number[] | undefined;
  let alpha = 1;
  const rgbMatch = v.match(/^rgba?\(([^)]+)\)$/);
  const srgbMatch = v.match(/^color\(srgb\s+([^)]+)\)$/);
  if (rgbMatch) {
    const parts = rgbMatch[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    rgb = parts.slice(0, 3);
    if (parts.length > 3) alpha = parts[3];
  } else if (srgbMatch) {
    const parts = srgbMatch[1]
      .split(/[\s/]+/)
      .filter(Boolean)
      .map(Number);
    rgb = parts.slice(0, 3).map((x) => x * 255);
    if (parts.length > 3) alpha = parts[3];
  }
  if (!rgb || rgb.some(Number.isNaN) || alpha === 0) return null;
  const { l, c, h } = rgbToOklch(rgb[0], rgb[1], rgb[2]);
  const base = `${round(l, 3)} ${round(c, 3)} ${round(h, 1)}`;
  return alpha < 1 ? `oklch(${base} / ${round(alpha, 2)})` : `oklch(${base})`;
}

export type FrontMatter = Record<string, string | string[]>;

/** `---` front matter: `key: value`, with `[a, b]` read as a list. */
export function readFrontMatter(text: string): { data: FrontMatter; body: string } {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: text };
  const data: FrontMatter = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (!kv) continue;
    const list = kv[2].match(/^\[(.*)\]$/);
    data[kv[1]] = list
      ? list[1]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : kv[2];
  }
  return { data, body: text.slice(m[0].length) };
}

export function writeFrontMatter(data: FrontMatter, body: string): string {
  const lines = Object.entries(data).map(
    ([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(", ")}]` : v}`,
  );
  return `---\n${lines.join("\n")}\n---\n${body}`;
}

/**
 * Put `generated` between `<!-- name -->` and `<!-- /name -->`, leaving every
 * hand-written line in the document alone. Without markers yet, the block
 * goes at the end.
 */
export function replaceGenerated(doc: string, generated: string, name = "brand:generated"): string {
  const START = `<!-- ${name} -->`;
  const END = `<!-- /${name} -->`;
  const block = `${START}\n${generated.trim()}\n${END}`;
  const start = doc.indexOf(START);
  const end = doc.indexOf(END);
  if (start === -1 || end === -1 || end < start) return `${doc.trimEnd()}\n\n${block}\n`;
  return doc.slice(0, start) + block + doc.slice(end + END.length);
}

export interface FontFace {
  family: string;
  weight: string;
  file: string;
}

/** The self-hosted faces: each `@font-face` block's family, weight and file. */
export function fontFaces(css: string): FontFace[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body]) => ({
    family: body.match(/font-family:\s*["']?([^"';]+)["']?/)?.[1].trim() ?? "",
    weight: body.match(/font-weight:\s*([^;]+);/)?.[1].trim() ?? "400",
    file: body.match(/url\(["']?([^"')]+)["']?\)/)?.[1] ?? "",
  }));
}

/**
 * The one tag vocabulary that references (design/references/*\/notes.md) and
 * the pattern recipes (the frugal skill's references/patterns.md) share, so
 * `npm run ref -- --list pricing` finds what the pricing recipe points at.
 * Close to the names public reference libraries use, so they carry over.
 */
export const TAGS = {
  sections: [
    "hero",
    "nav",
    "features",
    "pricing",
    "faq",
    "testimonials",
    "cta",
    "gallery",
    "blog",
    "stats",
    "footer",
  ],
  screens: [
    "home",
    "auth",
    "onboarding",
    "empty",
    "settings",
    "search",
    "profile",
    "list",
    "detail",
    "form",
    "dashboard",
    "feed",
  ],
} as const;

export const ALL_TAGS: readonly string[] = [...TAGS.sections, ...TAGS.screens];
