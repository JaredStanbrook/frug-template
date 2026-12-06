import { themeCss } from "../../components/ui/theme";

/**
 * Bright warm white and ink, round everything, an ember glow (amber,
 * vermilion, plum) behind the prompt boxes. Archivo a little narrow and heavy.
 */
export const css = themeCss("kiln", {
  light: {
    background: "oklch(0.99 0.004 75)",
    foreground: "oklch(0.2 0.012 50)",
    card: "oklch(1 0 0)",
    "card-foreground": "oklch(0.2 0.012 50)",
    muted: "oklch(0.965 0.008 75)",
    "muted-foreground": "oklch(0.49 0.015 55)",
    primary: "oklch(0.2 0.012 50)",
    "primary-foreground": "oklch(0.99 0.004 75)",
    secondary: "oklch(0.94 0.01 70)",
    "secondary-foreground": "oklch(0.2 0.012 50)",
    accent: "oklch(0.95 0.012 70)",
    "accent-foreground": "oklch(0.2 0.012 50)",
    border: "oklch(0.91 0.01 70)",
    input: "oklch(0.62 0.012 60)",
    ring: "oklch(0.2 0.012 50)",
    radius: "1rem",
    "glow-a": "oklch(0.82 0.14 70)",
    "glow-b": "oklch(0.7 0.18 35)",
    "glow-c": "oklch(0.62 0.16 350)",
    // The app thumbnails in the gallery.
    "chart-1": "oklch(0.78 0.13 70)",
    "chart-2": "oklch(0.66 0.18 35)",
    "chart-3": "oklch(0.55 0.14 345)",
  },
  dark: {
    background: "oklch(0.16 0.008 50)",
    foreground: "oklch(0.96 0.005 75)",
    card: "oklch(0.225 0.01 50)",
    "card-foreground": "oklch(0.96 0.005 75)",
    muted: "oklch(0.19 0.009 50)",
    "muted-foreground": "oklch(0.72 0.012 70)",
    primary: "oklch(0.96 0.005 75)",
    "primary-foreground": "oklch(0.16 0.008 50)",
    secondary: "oklch(0.28 0.01 50)",
    "secondary-foreground": "oklch(0.96 0.005 75)",
    accent: "oklch(0.27 0.01 50)",
    "accent-foreground": "oklch(0.96 0.005 75)",
    border: "oklch(0.3 0.01 50)",
    input: "oklch(0.52 0.012 50)",
    ring: "oklch(0.96 0.005 75)",
    "glow-a": "oklch(0.55 0.13 60)",
    "glow-b": "oklch(0.48 0.16 35)",
    "glow-c": "oklch(0.4 0.13 345)",
    "chart-1": "oklch(0.72 0.12 70)",
    "chart-2": "oklch(0.64 0.16 35)",
    "chart-3": "oklch(0.6 0.13 345)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 92%; font-weight: 650; letter-spacing: -0.035em;",
});
