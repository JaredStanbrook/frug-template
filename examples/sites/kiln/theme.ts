import { themeCss } from "../../components/ui/theme";

/**
 * Bright warm white and ink, round everything, an ember glow (amber,
 * vermilion, plum) behind the prompt boxes. Archivo a little narrow and heavy.
 */
export const css = themeCss("kiln", {
  light: {
    "color-base-200": "oklch(0.99 0.004 75)",
    "color-base-content": "oklch(0.2 0.012 50)",
    "color-base-100": "oklch(1 0 0)",
    "color-base-300": "oklch(0.965 0.008 75)",
    "color-primary": "oklch(0.2 0.012 50)",
    "color-primary-content": "oklch(0.99 0.004 75)",
    "color-secondary": "oklch(0.94 0.01 70)",
    "color-secondary-content": "oklch(0.2 0.012 50)",
    "accent-base-content": "oklch(0.2 0.012 50)",
    "radius-field": "1rem",
    "glow-a": "oklch(0.82 0.14 70)",
    "glow-b": "oklch(0.7 0.18 35)",
    "glow-c": "oklch(0.62 0.16 350)",
    // The app thumbnails in the gallery.
    "color-chart-1": "oklch(0.78 0.13 70)",
    "color-chart-2": "oklch(0.66 0.18 35)",
    "color-chart-3": "oklch(0.55 0.14 345)",
  },
  dark: {
    "color-base-200": "oklch(0.16 0.008 50)",
    "color-base-content": "oklch(0.96 0.005 75)",
    "color-base-100": "oklch(0.225 0.01 50)",
    "color-base-300": "oklch(0.19 0.009 50)",
    "color-primary": "oklch(0.96 0.005 75)",
    "color-primary-content": "oklch(0.16 0.008 50)",
    "color-secondary": "oklch(0.28 0.01 50)",
    "color-secondary-content": "oklch(0.96 0.005 75)",
    "accent-base-content": "oklch(0.96 0.005 75)",
    "glow-a": "oklch(0.55 0.13 60)",
    "glow-b": "oklch(0.48 0.16 35)",
    "glow-c": "oklch(0.4 0.13 345)",
    "color-chart-1": "oklch(0.72 0.12 70)",
    "color-chart-2": "oklch(0.64 0.16 35)",
    "color-chart-3": "oklch(0.6 0.13 345)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 92%; font-weight: 650; letter-spacing: -0.035em;",
});
