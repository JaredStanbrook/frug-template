/**
 * Button classes, so every button in these sections shares one shape and the
 * colours stay tokens: `primary` (one per screen), `secondary`, `outline`,
 * `ghost`, with pill or square corners. Copied from examples/components/ui.
 */
const base =
  "inline-flex h-11 items-center justify-center gap-2 px-5 text-sm font-medium whitespace-nowrap " +
  "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
  "focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const variants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/85",
  secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/70",
  outline: "border border-input hover:bg-accent hover:text-accent-foreground",
  ghost: "text-muted-foreground hover:text-foreground",
};

export type ButtonVariant = keyof typeof variants;

export const button = (variant: ButtonVariant = "primary", shape: "pill" | "square" = "pill") =>
  `${base} ${variants[variant]} ${shape === "pill" ? "rounded-full" : "rounded-md"}`;
