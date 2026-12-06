import { themeCss } from "../../components/ui/theme";

/**
 * Cool white and graphite with one teal accent, used for the second line of
 * the hero, the main button and the drawings. Archivo at normal width, weight
 * 500, small rounded corners.
 */
export const css = themeCss("basalt", {
  light: {
    "color-base-200": "oklch(0.99 0.002 220)",
    "color-base-content": "oklch(0.2 0.01 230)",
    "color-base-100": "oklch(1 0 0)",
    "color-base-300": "oklch(0.965 0.004 220)",
    "color-primary": "oklch(0.48 0.1 200)",
    "color-primary-content": "oklch(0.99 0.002 220)",
    "color-secondary": "oklch(0.95 0.006 220)",
    "color-secondary-content": "oklch(0.2 0.01 230)",
    "accent-base-content": "oklch(0.2 0.01 230)",
    "radius-field": "0.5rem",
  },
  dark: {
    "color-base-200": "oklch(0.17 0.006 230)",
    "color-base-content": "oklch(0.95 0.004 220)",
    "color-base-100": "oklch(0.205 0.008 230)",
    "color-base-300": "oklch(0.22 0.008 230)",
    "color-primary": "oklch(0.78 0.11 192)",
    "color-primary-content": "oklch(0.17 0.006 230)",
    "color-secondary": "oklch(0.27 0.008 230)",
    "color-secondary-content": "oklch(0.95 0.004 220)",
    "accent-base-content": "oklch(0.95 0.004 220)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 100%; font-weight: 500; letter-spacing: -0.025em;",
});
