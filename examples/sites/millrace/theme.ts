import { themeCss } from "../../components/ui/theme";

/**
 * Cool paper, ink, and one signal orange for charts and the dot field
 * (graphics only, never text). Monospace headings, square-ish corners.
 */
export const css = themeCss("millrace", {
  light: {
    "color-base-200": "oklch(0.975 0.004 255)",
    "color-base-content": "oklch(0.2 0.02 265)",
    "color-base-100": "oklch(0.995 0.002 255)",
    "color-base-300": "oklch(0.95 0.006 255)",
    "color-primary": "oklch(0.2 0.02 265)",
    "color-primary-content": "oklch(0.975 0.004 255)",
    "color-secondary": "oklch(0.93 0.008 255)",
    "color-secondary-content": "oklch(0.2 0.02 265)",
    "accent-base-content": "oklch(0.2 0.02 265)",
    "color-chart-1": "oklch(0.64 0.19 40)",
    "radius-field": "0.25rem",
  },
  dark: {
    "color-base-200": "oklch(0.16 0.012 265)",
    "color-base-content": "oklch(0.95 0.006 255)",
    "color-base-100": "oklch(0.2 0.014 265)",
    "color-base-300": "oklch(0.22 0.014 265)",
    "color-primary": "oklch(0.95 0.006 255)",
    "color-primary-content": "oklch(0.16 0.012 265)",
    "color-secondary": "oklch(0.27 0.015 265)",
    "color-secondary-content": "oklch(0.95 0.006 255)",
    "accent-base-content": "oklch(0.95 0.006 255)",
    "color-chart-1": "oklch(0.74 0.16 50)",
  },
  display:
    "font-family: var(--font-mono); font-stretch: 100%; font-weight: 450; letter-spacing: -0.03em;",
});
