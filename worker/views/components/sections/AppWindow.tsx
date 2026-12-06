import type { Child } from "hono/jsx";

/**
 * A desktop window drawn in tokens: the frame for a product mock. Decorative,
 * so it is hidden from screen readers; say what it shows in the text beside it.
 */
export const AppWindow = ({
  title,
  class: className = "",
  children,
}: {
  title: string;
  class?: string;
  children: Child;
}) => (
  <div
    aria-hidden="true"
    class={`overflow-hidden rounded-lg border border-input bg-card text-card-foreground ${className}`}
  >
    <div class="relative flex h-9 items-center border-b px-3">
      <span class="flex gap-1.5">
        <span class="size-2.5 rounded-full bg-border"></span>
        <span class="size-2.5 rounded-full bg-border"></span>
        <span class="size-2.5 rounded-full bg-border"></span>
      </span>
      <span class="absolute inset-x-0 text-center text-xs text-muted-foreground">{title}</span>
    </div>
    {children}
  </div>
);
