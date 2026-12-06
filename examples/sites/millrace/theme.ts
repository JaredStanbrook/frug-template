import { themeCss } from "../../components/ui/theme";

/**
 * Cool paper, ink, and one signal orange for charts and the dot field
 * (graphics only, never text). Monospace headings, square-ish corners.
 */
export const css = themeCss("millrace", {
  light: {
    background: "oklch(0.975 0.004 255)",
    foreground: "oklch(0.2 0.02 265)",
    card: "oklch(0.995 0.002 255)",
    "card-foreground": "oklch(0.2 0.02 265)",
    muted: "oklch(0.95 0.006 255)",
    "muted-foreground": "oklch(0.49 0.02 265)",
    primary: "oklch(0.2 0.02 265)",
    "primary-foreground": "oklch(0.975 0.004 255)",
    secondary: "oklch(0.93 0.008 255)",
    "secondary-foreground": "oklch(0.2 0.02 265)",
    accent: "oklch(0.94 0.008 255)",
    "accent-foreground": "oklch(0.2 0.02 265)",
    border: "oklch(0.89 0.008 255)",
    input: "oklch(0.6 0.015 265)",
    ring: "oklch(0.62 0.19 40)",
    "chart-1": "oklch(0.64 0.19 40)",
    radius: "0.25rem",
  },
  dark: {
    background: "oklch(0.16 0.012 265)",
    foreground: "oklch(0.95 0.006 255)",
    card: "oklch(0.2 0.014 265)",
    "card-foreground": "oklch(0.95 0.006 255)",
    muted: "oklch(0.22 0.014 265)",
    "muted-foreground": "oklch(0.71 0.015 260)",
    primary: "oklch(0.95 0.006 255)",
    "primary-foreground": "oklch(0.16 0.012 265)",
    secondary: "oklch(0.27 0.015 265)",
    "secondary-foreground": "oklch(0.95 0.006 255)",
    accent: "oklch(0.25 0.015 265)",
    "accent-foreground": "oklch(0.95 0.006 255)",
    border: "oklch(0.3 0.015 265)",
    input: "oklch(0.5 0.02 265)",
    ring: "oklch(0.74 0.16 50)",
    "chart-1": "oklch(0.74 0.16 50)",
  },
  display:
    "font-family: var(--font-mono); font-stretch: 100%; font-weight: 450; letter-spacing: -0.03em;",
});
