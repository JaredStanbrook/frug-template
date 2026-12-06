import { themeCss } from "../../components/ui/theme";

/**
 * Cool white and graphite with one teal accent, used for the second line of
 * the hero, the main button and the drawings. Archivo at normal width, weight
 * 500, small rounded corners.
 */
export const css = themeCss("basalt", {
  light: {
    background: "oklch(0.99 0.002 220)",
    foreground: "oklch(0.2 0.01 230)",
    card: "oklch(1 0 0)",
    "card-foreground": "oklch(0.2 0.01 230)",
    muted: "oklch(0.965 0.004 220)",
    "muted-foreground": "oklch(0.5 0.012 230)",
    primary: "oklch(0.48 0.1 200)",
    "primary-foreground": "oklch(0.99 0.002 220)",
    secondary: "oklch(0.95 0.006 220)",
    "secondary-foreground": "oklch(0.2 0.01 230)",
    accent: "oklch(0.95 0.01 210)",
    "accent-foreground": "oklch(0.2 0.01 230)",
    border: "oklch(0.91 0.006 230)",
    input: "oklch(0.62 0.01 230)",
    ring: "oklch(0.48 0.1 200)",
    radius: "0.5rem",
  },
  dark: {
    background: "oklch(0.17 0.006 230)",
    foreground: "oklch(0.95 0.004 220)",
    card: "oklch(0.205 0.008 230)",
    "card-foreground": "oklch(0.95 0.004 220)",
    muted: "oklch(0.22 0.008 230)",
    "muted-foreground": "oklch(0.71 0.01 230)",
    primary: "oklch(0.78 0.11 192)",
    "primary-foreground": "oklch(0.17 0.006 230)",
    secondary: "oklch(0.27 0.008 230)",
    "secondary-foreground": "oklch(0.95 0.004 220)",
    accent: "oklch(0.26 0.01 210)",
    "accent-foreground": "oklch(0.95 0.004 220)",
    border: "oklch(0.3 0.008 230)",
    input: "oklch(0.5 0.01 230)",
    ring: "oklch(0.78 0.11 192)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 100%; font-weight: 500; letter-spacing: -0.025em;",
});
