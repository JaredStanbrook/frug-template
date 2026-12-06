import { themeCss } from "../../components/ui/theme";

/** Warm paper and ink, pill buttons, a plain grotesk at normal width. */
export const css = themeCss("kestrel", {
  light: {
    background: "oklch(0.975 0.005 85)",
    foreground: "oklch(0.21 0.01 70)",
    card: "oklch(0.993 0.003 85)",
    "card-foreground": "oklch(0.21 0.01 70)",
    muted: "oklch(0.948 0.007 85)",
    "muted-foreground": "oklch(0.5 0.012 70)",
    primary: "oklch(0.24 0.01 70)",
    "primary-foreground": "oklch(0.975 0.005 85)",
    secondary: "oklch(0.915 0.01 80)",
    "secondary-foreground": "oklch(0.21 0.01 70)",
    accent: "oklch(0.93 0.008 80)",
    "accent-foreground": "oklch(0.21 0.01 70)",
    border: "oklch(0.895 0.008 80)",
    input: "oklch(0.6 0.01 80)",
    ring: "oklch(0.24 0.01 70)",
    radius: "0.75rem",
    // The painted fields behind the product windows.
    "paint-a": "oklch(0.83 0.05 150)",
    "paint-b": "oklch(0.86 0.04 230)",
    "paint-c": "oklch(0.91 0.035 85)",
  },
  dark: {
    background: "oklch(0.17 0.006 70)",
    foreground: "oklch(0.94 0.006 85)",
    card: "oklch(0.21 0.007 70)",
    "card-foreground": "oklch(0.94 0.006 85)",
    muted: "oklch(0.215 0.007 70)",
    "muted-foreground": "oklch(0.7 0.01 80)",
    primary: "oklch(0.94 0.006 85)",
    "primary-foreground": "oklch(0.17 0.006 70)",
    secondary: "oklch(0.28 0.008 70)",
    "secondary-foreground": "oklch(0.94 0.006 85)",
    accent: "oklch(0.26 0.008 70)",
    "accent-foreground": "oklch(0.94 0.006 85)",
    border: "oklch(0.3 0.008 70)",
    input: "oklch(0.5 0.01 70)",
    ring: "oklch(0.94 0.006 85)",
    "paint-a": "oklch(0.34 0.045 150)",
    "paint-b": "oklch(0.32 0.045 230)",
    "paint-c": "oklch(0.37 0.035 70)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 100%; font-weight: 440; letter-spacing: -0.015em;",
});
