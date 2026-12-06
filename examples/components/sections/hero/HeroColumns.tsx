import type { Child } from "hono/jsx";

/**
 * A two-line headline on the left, its second line in the accent, the lead on
 * the right, actions under the headline. Short and even: for a product that
 * explains itself in the sections below.
 */
export const HeroColumns = ({
  title,
  accent,
  lead,
  actions,
}: {
  title: string;
  accent: string;
  lead: Child;
  actions: Child;
}) => (
  <section class="mx-auto grid max-w-6xl gap-8 px-4 pt-16 pb-12 md:grid-cols-2 md:items-center md:pt-28 md:pb-20">
    <div class="space-y-8">
      <h1 class="font-display text-4xl leading-[1.05] md:text-5xl">
        {title}
        <span class="block text-primary">{accent}</span>
      </h1>
      <div class="flex flex-wrap gap-3">{actions}</div>
    </div>
    <p class="max-w-md text-lg leading-relaxed text-muted-foreground">{lead}</p>
  </section>
);
