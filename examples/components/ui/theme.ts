type Tokens = Record<string, string>;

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
  // `--color-border` and `--color-ring` are resolved on :root (the base layer's
  // border colour reads them), so each scope points them at its own tokens.
  const resolved = "--color-border: var(--border); --color-ring: var(--ring);";
  return [
    `${root} { ${block(light)} ${resolved} }`,
    `.dark ${root} { ${block(dark)} }`,
    `${root} :is(h1, .font-display) { ${display} }`,
  ].join("\n");
};
