import { themeCss } from "../../components/ui/theme";

/** Warm paper and ink, pill buttons, a plain grotesk at normal width. */
export const css = themeCss("kestrel", {
  light: {
    "color-base-200": "oklch(0.975 0.005 85)",
    "color-base-content": "oklch(0.21 0.01 70)",
    "color-base-100": "oklch(0.993 0.003 85)",
    "color-base-300": "oklch(0.948 0.007 85)",
    "color-primary": "oklch(0.24 0.01 70)",
    "color-primary-content": "oklch(0.975 0.005 85)",
    "color-secondary": "oklch(0.915 0.01 80)",
    "color-secondary-content": "oklch(0.21 0.01 70)",
    "accent-base-content": "oklch(0.21 0.01 70)",
    "radius-field": "0.75rem",
    // The painted fields behind the product windows.
    "paint-a": "oklch(0.83 0.05 150)",
    "paint-b": "oklch(0.86 0.04 230)",
    "paint-c": "oklch(0.91 0.035 85)",
  },
  dark: {
    "color-base-200": "oklch(0.17 0.006 70)",
    "color-base-content": "oklch(0.94 0.006 85)",
    "color-base-100": "oklch(0.21 0.007 70)",
    "color-base-300": "oklch(0.215 0.007 70)",
    "color-primary": "oklch(0.94 0.006 85)",
    "color-primary-content": "oklch(0.17 0.006 70)",
    "color-secondary": "oklch(0.28 0.008 70)",
    "color-secondary-content": "oklch(0.94 0.006 85)",
    "accent-base-content": "oklch(0.94 0.006 85)",
    "paint-a": "oklch(0.34 0.045 150)",
    "paint-b": "oklch(0.32 0.045 230)",
    "paint-c": "oklch(0.37 0.035 70)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 100%; font-weight: 400; letter-spacing: -0.01em;",
});
