type Tokens = Record<string, string>;

/** The template's shadow scale (worker/index.css), restated in each scope below. */
const shadows: Tokens = {
  "shadow-2xs": "0 1px 0 0",
  "shadow-xs": "0 1px 1px 0",
  "shadow-sm": "0 1px 2px 0",
  shadow: "0 1px 3px 0",
  "shadow-md": "0 4px 10px -4px",
  "shadow-lg": "0 10px 24px -8px",
  "shadow-xl": "0 16px 32px -10px",
  "shadow-2xl": "0 24px 48px -12px",
};

/**
 * A site's theme as CSS: its token values for light and dark, scoped to its
 * `[data-example]` root, plus how its headings look. The template's base
 * rule sets `h1` and `.font-display` condensed and heavy; each site resets
 * that to its own face.
 */
export const themeCss = (
  name: string,
  { light, dark, display }: { light: Tokens; dark: Tokens; display: string },
) => {
  const block = (tokens: Tokens) =>
    Object.entries(tokens)
      .map(([key, value]) => `--${key}: ${value};`)
      .join(" ");
  const root = `[data-example="${name}"]`;
  // Some tokens are built from others on :root, which fixes the value there:
  // `--color-border` and `--color-ring` (the base layer's border colour reads
  // them) and the shadow scale (it reads `--shadow-ink`). Each scope restates
  // them so they follow its own tokens. Shadows are tinted with the site's
  // foreground unless its theme sets `shadow-ink`.
  const resolved = [
    "--color-border: var(--border); --color-ring: var(--ring);",
    ...Object.entries(shadows).map(([key, size]) => `--${key}: ${size} var(--shadow-ink);`),
  ].join(" ");
  const ink = {
    light: "--shadow-ink: color-mix(in oklch, var(--foreground) 12%, transparent);",
    dark: "--shadow-ink: oklch(0 0 0 / 0.5);",
  };
  return [
    `${root} { ${ink.light} ${block(light)} ${resolved} }`,
    `.dark ${root} { ${ink.dark} ${block(dark)} }`,
    `${root} :is(h1, .font-display) { ${display} }`,
  ].join("\n");
};
