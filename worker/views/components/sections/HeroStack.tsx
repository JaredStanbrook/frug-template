import type { Child } from "hono/jsx";

/**
 * Words above, the product below, full width: for a product people need to
 * see. `align` centres the words for a launch moment; left reads as a tool.
 */
export const HeroStack = ({
  title,
  lead,
  actions,
  visual,
  align = "left",
  class: className = "",
}: {
  title: Child;
  lead?: Child;
  actions?: Child;
  visual?: Child;
  align?: "left" | "center";
  class?: string;
}) => (
  <section class={`mx-auto max-w-6xl px-4 pt-12 pb-16 md:pt-20 ${className}`}>
    <div class={`space-y-5 ${align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}`}>
      <h1 class="font-display text-5xl leading-[0.95] md:text-7xl">{title}</h1>
      {lead ? <p class="text-lg leading-relaxed text-muted-foreground">{lead}</p> : null}
      {actions ? (
        <div class={`flex flex-wrap gap-3 pt-1 ${align === "center" ? "justify-center" : ""}`}>
          {actions}
        </div>
      ) : null}
    </div>
    {visual ? <div class="mt-12 md:mt-16">{visual}</div> : null}
  </section>
);
