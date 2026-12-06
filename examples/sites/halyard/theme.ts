import { themeCss } from "../../components/ui/theme";

/** Black on white and white on black, nothing else; wide, tight headings and square buttons. */
export const css = themeCss("halyard", {
  light: {
    "color-base-200": "oklch(0.985 0 0)",
    "color-base-content": "oklch(0.145 0 0)",
    "color-base-100": "oklch(1 0 0)",
    "color-base-300": "oklch(0.965 0 0)",
    "color-primary": "oklch(0.145 0 0)",
    "color-primary-content": "oklch(0.985 0 0)",
    "color-secondary": "oklch(0.94 0 0)",
    "color-secondary-content": "oklch(0.145 0 0)",
    "accent-base-content": "oklch(0.145 0 0)",
    "radius-field": "0.5rem",
  },
  dark: {
    "color-base-200": "oklch(0.13 0 0)",
    "color-base-content": "oklch(0.97 0 0)",
    "color-base-100": "oklch(0.17 0 0)",
    "color-base-300": "oklch(0.19 0 0)",
    "color-primary": "oklch(0.97 0 0)",
    "color-primary-content": "oklch(0.13 0 0)",
    "color-secondary": "oklch(0.25 0 0)",
    "color-secondary-content": "oklch(0.97 0 0)",
    "accent-base-content": "oklch(0.97 0 0)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 112%; font-weight: 600; letter-spacing: -0.05em;",
});
