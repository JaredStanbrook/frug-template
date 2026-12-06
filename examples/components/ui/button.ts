/**
 * Button classes, so every example's buttons share one shape and the colours
 * stay tokens. A site picks the shape it needs: Kestrel and Halyard use pills,
 * Millrace square corners.
 */
const base =
  "inline-flex h-11 items-center justify-center gap-2 px-5 text-sm font-medium whitespace-nowrap " +
  "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary " +
  "focus-visible:ring-offset-2 focus-visible:ring-offset-base-200";

const variants = {
  primary: "bg-primary text-primary-content hover:bg-primary/85",
  secondary: "bg-secondary text-secondary-content hover:bg-secondary/70",
  outline: "border border-base-content/50 hover:bg-base-300 hover:text-base-content",
  ghost: "text-base-content/70 hover:text-base-content",
};

export type ButtonVariant = keyof typeof variants;

export const button = (variant: ButtonVariant = "primary", shape: "pill" | "square" = "pill") =>
  `${base} ${variants[variant]} ${shape === "pill" ? "rounded-full" : "rounded-md"}`;
