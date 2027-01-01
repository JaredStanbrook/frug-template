import { describe, it, expect } from "vitest";
import { globSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { themeTokens } from "../scripts/lib/design";
import { renameTokens } from "../scripts/migrate/daisyui-names";

/**
 * Static checks for mistakes that type-check, lint clean, and render without
 * throwing — so nothing else in this suite can catch them. The styling ones
 * shipped in the site this template was extracted from, and were only noticed
 * by a human looking at the wrong mode or the wrong device. The others catch
 * a component pasted from an external library before it was adapted (frugal
 * skill, references/discovery.md).
 *
 * Add a `theme-exempt` marker at the end of a line to opt out, for the case
 * that is genuinely right — a QR code that must sit on white whatever the
 * theme does, say.
 */

const ROOTS = [
  ...globSync("worker/features/*/{client,views}"),
  "worker/site",
  "worker/core/views",
  "worker/core/components",
  "worker/core/routes",
];
// frugal:example:start
ROOTS.push("examples");
// frugal:example:end

const sourceFiles = (dir: string): string[] => {
  let out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out = out.concat(sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
};

interface Line {
  file: string;
  line: number;
  text: string;
}

/** Source lines, minus comments and anything explicitly exempted. */
const codeLines = (): Line[] =>
  ROOTS.flatMap((root) =>
    sourceFiles(root).flatMap((file) =>
      readFileSync(file, "utf8")
        .split("\n")
        .map((text, i) => ({ file, line: i + 1, text })),
    ),
  ).filter(({ text }) => {
    const trimmed = text.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*"))
      return false;
    return !text.includes("theme-exempt");
  });

const report = (hits: Line[]) =>
  hits.map((h) => `${h.file}:${h.line}  ${h.text.trim().slice(0, 100)}`);

describe("styling conventions", () => {
  /**
   * The raw Tailwind palette has no dark-mode counterpart. A pale tint paired
   * with dark text — `bg-emerald-100 text-emerald-800` — reads correctly in
   * light mode and renders dark-on-dark the moment the theme flips. That is
   * exactly how the profile page shipped its status badges.
   *
   * A `dark:` override does not fix it either: `bg-white dark:bg-gray-900`
   * works in both modes and ignores the brand in both. That pair is how
   * component libraries publish dark mode, so it is also how a pasted HyperUI
   * or Flowbite example arrives. So no palette colour passes, whatever the
   * shade and whatever variant sits beside it.
   *
   * The fix is a semantic token. `success` and `warning` exist alongside
   * `primary`, `destructive` and the rest so that status UI never has to
   * reach for the palette at all. A translucent black scrim behind a dialog
   * (`bg-black/50`) reads the same in both modes, so it is allowed.
   */
  it("uses theme tokens rather than palette colours", () => {
    const families =
      "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
    const palette = new RegExp(
      `\\b(?:bg|text|border|ring|fill|stroke|from|via|to|divide|outline|placeholder|shadow|decoration|accent|caret)-(?:(?:${families})-\\d{2,3}|white|black)\\b`,
    );

    const hits = codeLines().filter(({ text }) =>
      palette.test(text.replace(/\bbg-black\/\d+/g, "")),
    );

    expect(report(hits), "Palette colours ignore the theme").toEqual([]);
  });

  /**
   * A control revealed only on hover does not exist on a touch device: there
   * is no hover, so it can never be shown and never be tapped. The profile
   * page hid its only "edit your display name" button this way, and the
   * toaster hid its only dismiss button, leaving a phone no way to do either.
   *
   * Reveal-on-hover is fine for decoration. It is never fine for the only way
   * to perform an action.
   */
  it("has no hover-only interactive controls", () => {
    const hits = codeLines().filter(({ text }) =>
      /opacity-0[^"]*group-hover:opacity-100/.test(text),
    );

    expect(report(hits), "Hover-only controls are unreachable on touch").toEqual([]);
  });

  /**
   * Libraries wire their interactions with their own scripts: Alpine
   * (`x-data`, `@click="…"`), Flowbite (`data-accordion`,
   * `data-dropdown-toggle`) and Preline (`hs-accordion`, `data-hs-overlay`).
   * None of those scripts ships here, so a pasted example renders and does
   * nothing when clicked. Rebuild the behaviour with native elements, HTMX or
   * a Lit island. Lit's own `@click=${…}` is a binding, not a string, and passes.
   */
  it("has no interaction hooks from external libraries", () => {
    const hooks =
      /\bx-(?:data|show|on|bind|model|init|if|for|transition|cloak|ref)\b|@click="|\bdata-(?:dropdown|collapse|modal|drawer|accordion|popover|tooltip|tabs|carousel|dial|dismiss)(?:-[a-z]+)*=|\bdata-hs-|(?<![\w-])hs-[a-z]/;

    const hits = codeLines().filter(({ text }) => hooks.test(text));

    expect(report(hits), "Library scripts are not loaded here").toEqual([]);
  });
});

describe("adapted components", () => {
  /**
   * The libraries' licences ask for their notice to travel with the code.
   * An adapted file names its source on its first line, and the library it
   * names has to be in THIRD-PARTY-NOTICES.md.
   */
  it("credit a library listed in THIRD-PARTY-NOTICES.md", () => {
    const notices = readFileSync("THIRD-PARTY-NOTICES.md", "utf8");
    const listed = [...notices.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());

    const unlisted = ROOTS.flatMap((root) => sourceFiles(root))
      .flatMap((file) =>
        [...readFileSync(file, "utf8").matchAll(/Adapted from (.+)$/gm)].map((m) => ({
          file,
          credit: m[1],
        })),
      )
      .filter(({ credit }) => !listed.some((name) => credit.startsWith(`${name} `)))
      .map(({ file, credit }) => `${file}  Adapted from ${credit}`);

    expect(unlisted, "Add the library and its licence to THIRD-PARTY-NOTICES.md").toEqual([]);
  });
});

describe("daisyUI", () => {
  /**
   * daisyUI is installed with a `d-` prefix (`worker/index.css`), so only the
   * components a page uses are built. A class copied from its docs without
   * the prefix renders unstyled, with no error anywhere. These names are
   * daisyUI's own: none of them is a Tailwind utility or one of ours. Bare
   * `badge`, `card` or `menu` are left out because plain words like those are
   * fair names for a site's own classes.
   */
  it("uses daisyUI classes with their d- prefix", () => {
    const daisy =
      /^(?:[\w-]+:)*(?:btn(?:-[a-z]+)?|card-(?:body|title|actions|border)|modal-(?:box|action|backdrop|toggle)|alert-(?:info|success|warning|error|soft|outline|dash)|badge-(?:neutral|primary|secondary|accent|info|success|warning|error|ghost|outline|soft|dash)|collapse-(?:title|content|arrow|plus)|input-bordered|select-bordered|tab-active|tabs-(?:box|border|lift|boxed|bordered|lifted)|stat-(?:title|value|desc|figure|actions)|join-item|dropdown-(?:content|end|top|left|right|hover)|drawer-(?:toggle|content|side|overlay|end)|loading-(?:spinner|dots|ring|ball|bars|infinity)|menu-title|navbar-(?:start|center|end)|toggle-(?:primary|secondary|accent|success|warning|error)|floating-label)$/;

    const hits = codeLines().filter(({ text }) =>
      [...text.matchAll(/\bclass="([^"]*)"/g)].some((m) =>
        m[1].split(/\s+/).some((name) => daisy.test(name)),
      ),
    );

    expect(report(hits), "Write daisyUI classes as d-btn, d-card-body and so on").toEqual([]);
  });

  /**
   * Light and dark come from `.dark` and the variables in worker/index.css.
   * daisyUI's own themes, switched with `data-theme` or a `theme-controller`
   * input, would replace those colours and fight the theme switch.
   */
  it("uses no daisyUI themes", () => {
    const hits = codeLines().filter(({ text }) => /\bdata-theme=|\btheme-controller\b/.test(text));

    expect(report(hits), "The tokens and .dark are the only theme").toEqual([]);
  });

  /**
   * daisyUI's theme variables are the theme. One left out of a mode leaves
   * every daisyUI component and colour class that reads it unset there,
   * without an error: a missing `--color-base-300` in `.dark` takes every
   * hairline with it.
   */
  it("defines every daisyUI colour in both modes", () => {
    const { light, dark } = themeTokens(readFileSync("worker/index.css", "utf8"));
    const names = ["base-100", "base-200", "base-300", "base-content"].concat(
      ["primary", "secondary", "accent", "neutral", "info", "success", "warning", "error"].flatMap(
        (n) => [n, `${n}-content`],
      ),
    );
    const missing = names.flatMap((n) =>
      [
        [`color-${n}`, light, ":root"],
        [`color-${n}`, dark, ".dark"],
      ]
        .filter(([key, tokens]) => !((key as string) in (tokens as object)))
        .map(([key, , scope]) => `--${key} in ${scope}`),
    );
    expect(missing).toEqual([]);
    expect(light.border, "--border is daisyUI's border width").toBe("1px");
  });

  /**
   * The colour names before 1.0 (`bg-card`, `text-muted-foreground`,
   * `border-input`) build no CSS now, so an element using one silently loses
   * its colour. They also arrive in code written for shadcn/ui.
   * `scripts/migrate/daisyui-names.ts` rewrites them, and this fails on any
   * line it would still change.
   */
  it("uses daisyUI's colour names", () => {
    const hits = codeLines().filter(({ text }) => renameTokens(text) !== text);

    expect(report(hits), "Run npx tsx scripts/migrate/daisyui-names.ts").toEqual([]);
  });
});
