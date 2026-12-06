import type { Child } from "hono/jsx";

/** A closing band: the offer on the left, its actions on the right. */
export const CtaBand = ({
  title,
  lead,
  actions,
}: {
  title: string;
  lead?: string;
  actions: Child;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-12">
    <div class="flex flex-col gap-6 rounded-lg border bg-base-100 p-6 md:flex-row md:items-center md:justify-between md:p-10">
      <div class="space-y-2">
        <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
        {lead ? <p class="text-base-content/70">{lead}</p> : null}
      </div>
      <div class="flex shrink-0 flex-wrap gap-3">{actions}</div>
    </div>
  </section>
);
