import { themeCss } from "../../components/ui/theme";

/** Black on white and white on black, nothing else; wide, tight headings and square buttons. */
export const css = themeCss("halyard", {
  light: {
    background: "oklch(0.985 0 0)",
    foreground: "oklch(0.145 0 0)",
    card: "oklch(1 0 0)",
    "card-foreground": "oklch(0.145 0 0)",
    muted: "oklch(0.965 0 0)",
    "muted-foreground": "oklch(0.48 0 0)",
    primary: "oklch(0.145 0 0)",
    "primary-foreground": "oklch(0.985 0 0)",
    secondary: "oklch(0.94 0 0)",
    "secondary-foreground": "oklch(0.145 0 0)",
    accent: "oklch(0.95 0 0)",
    "accent-foreground": "oklch(0.145 0 0)",
    border: "oklch(0.91 0 0)",
    input: "oklch(0.62 0 0)",
    ring: "oklch(0.55 0.18 255)",
    radius: "0.5rem",
  },
  dark: {
    background: "oklch(0.13 0 0)",
    foreground: "oklch(0.97 0 0)",
    card: "oklch(0.17 0 0)",
    "card-foreground": "oklch(0.97 0 0)",
    muted: "oklch(0.19 0 0)",
    "muted-foreground": "oklch(0.71 0 0)",
    primary: "oklch(0.97 0 0)",
    "primary-foreground": "oklch(0.13 0 0)",
    secondary: "oklch(0.25 0 0)",
    "secondary-foreground": "oklch(0.97 0 0)",
    accent: "oklch(0.23 0 0)",
    "accent-foreground": "oklch(0.97 0 0)",
    border: "oklch(0.27 0 0)",
    input: "oklch(0.5 0 0)",
    ring: "oklch(0.65 0.17 255)",
  },
  display:
    "font-family: var(--font-sans); font-stretch: 112%; font-weight: 600; letter-spacing: -0.05em;",
});
