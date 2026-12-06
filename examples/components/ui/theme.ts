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
  return [
    `${root} { ${block(light)} }`,
    `.dark ${root} { ${block(dark)} }`,
    `${root} :is(h1, .font-display) { ${display} }`,
  ].join("\n");
};
