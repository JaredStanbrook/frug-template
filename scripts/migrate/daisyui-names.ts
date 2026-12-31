/**
 * Template 1.0.0 moved the theme's colour names to daisyUI's. This rewrites
 * the old names in a site's own code:
 *
 *   bg-card, bg-popover                  -> bg-base-100
 *   bg-background                        -> bg-base-200
 *   bg-muted, hover:bg-accent            -> bg-base-300, hover:bg-base-300
 *   text-foreground                      -> text-base-content
 *   text-muted-foreground                -> text-base-content/70
 *   border-border                        -> border-base-content/12
 *   border-input                         -> border-base-content/50
 *   ring-ring                            -> ring-primary
 *   bg-destructive                       -> bg-error
 *   text-primary-foreground              -> text-primary-content (and the rest of -foreground)
 *   var(--primary-foreground)            -> var(--color-primary-content), and so on
 *
 * Usage, after `npm run template -- upgrade` and after moving your own colours
 * in worker/index.css to the new names (CHANGELOG 1.0.0):
 *
 *   npx tsx scripts/migrate/daisyui-names.ts            # default source directories
 *   npx tsx scripts/migrate/daisyui-names.ts src lib    # other folders
 *
 * It rewrites .ts, .tsx and .css files in place and lists each one it changed,
 * so review the diff afterwards. It never touches a token's definition
 * (`--card: …` in `:root`), only the places that use one. Running it twice
 * changes nothing the second time. tests/conventions.test.ts fails on any old
 * name it would still rewrite.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Old token, new daisyUI colour, and the opacity a class takes when the old token had no exact twin. */
const CLASS_NAMES: Record<string, [string, number?]> = {
  background: ["base-200"],
  foreground: ["base-content"],
  card: ["base-100"],
  "card-foreground": ["base-content"],
  popover: ["base-100"],
  "popover-foreground": ["base-content"],
  "primary-foreground": ["primary-content"],
  "secondary-foreground": ["secondary-content"],
  muted: ["base-300"],
  "muted-foreground": ["base-content", 70],
  accent: ["base-300"],
  "accent-foreground": ["base-content"],
  destructive: ["error"],
  "destructive-foreground": ["error-content"],
  "success-foreground": ["success-content"],
  "warning-foreground": ["warning-content"],
  border: ["base-content", 12],
  input: ["base-content", 50],
  ring: ["primary"],
};

const mixed = (percent: number) =>
  `color-mix(in oklab, var(--color-base-content) ${percent}%, transparent)`;

/** The same, for `var(--x)` in CSS and inline styles. */
const VARIABLES: Record<string, string> = {
  ...Object.fromEntries(
    Object.entries(CLASS_NAMES).map(([old, [name, percent]]) => [
      old,
      percent ? mixed(percent) : `var(--color-${name})`,
    ]),
  ),
  primary: "var(--color-primary)",
  secondary: "var(--color-secondary)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  line: mixed(12),
  "chart-1": "var(--color-chart-1)",
  "chart-2": "var(--color-chart-2)",
  "chart-3": "var(--color-chart-3)",
  "chart-4": "var(--color-chart-4)",
  "chart-5": "var(--color-chart-5)",
  radius: "var(--radius-field)",
};

const alternatives = (names: string[]) =>
  names
    .sort((a, b) => b.length - a.length)
    .map((n) => n.replace(/-/g, "\\-"))
    .join("|");

const UTILITY = new RegExp(
  `(?<![\\w-])(bg|text|border(?:-[xytrblse])?|ring-offset|ring|outline|fill|stroke|from|via|to|divide|placeholder|decoration|shadow|caret|accent)-(${alternatives(Object.keys(CLASS_NAMES))})(?:\\/(\\d+))?(?![\\w-])`,
  "g",
);
const VARIABLE = new RegExp(`var\\(--(${alternatives(Object.keys(VARIABLES))})\\)`, "g");

/** `text` with every old colour name rewritten to daisyUI's. */
export function renameTokens(text: string): string {
  return text
    .replace(UTILITY, (_, utility: string, token: string, opacity?: string) => {
      const [name, percent] = CLASS_NAMES[token];
      const alpha = percent && opacity ? Math.round((percent * Number(opacity)) / 100) : percent;
      return `${utility}-${name}${alpha ? `/${alpha}` : opacity ? `/${opacity}` : ""}`;
    })
    .replace(VARIABLE, (_, token: string) => VARIABLES[token]);
}

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry.startsWith(".")) return [];
    if (statSync(full).isDirectory()) return files(full);
    return /\.(ts|tsx|css)$/.test(entry) ? [full] : [];
  });

if (import.meta.url === `file://${process.argv[1]}`) {
  const dirs = process.argv.slice(2);
  let changed = 0;
  if (!dirs.length) {
    dirs.push("worker");
    // frugal:example:start
    dirs.push("examples");
    // frugal:example:end
  }
  for (const file of dirs.flatMap(files)) {
    const before = readFileSync(file, "utf8");
    const after = renameTokens(before);
    if (after === before) continue;
    writeFileSync(file, after);
    console.log(file);
    changed++;
  }
  console.log(`${changed} file${changed === 1 ? "" : "s"} changed. Review the diff.`);
}
