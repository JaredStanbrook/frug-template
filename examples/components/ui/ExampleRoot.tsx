import type { Child } from "hono/jsx";

/**
 * The root of one example site: its theme, then its page.
 *
 * Every component reads theme tokens (`bg-background`, `text-primary`), so a
 * site's whole look is a set of token values scoped to `[data-example]`: the
 * same components render as three different sites. `css` comes from the
 * site's `theme.ts`. `font-sans` here re-reads `--font-sans` inside the scope.
 */
export const ExampleRoot = ({
  name,
  css,
  children,
}: {
  name: string;
  css: string;
  children: Child;
}) => (
  <div data-example={name} class="min-h-screen bg-background font-sans text-foreground">
    <style dangerouslySetInnerHTML={{ __html: css }} />
    {children}
  </div>
);
