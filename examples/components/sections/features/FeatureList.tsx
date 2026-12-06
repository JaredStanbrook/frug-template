import type { Child } from "hono/jsx";

/**
 * Features as rows that open one at a time (`<details name>`: no script),
 * beside one large panel. The first row starts open, so the section reads
 * before anyone clicks.
 */
export const FeatureList = ({
  title,
  lead,
  items,
  panel,
}: {
  title: string;
  lead?: string;
  items: { title: string; body: string }[];
  panel: Child;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <div class="grid gap-6 md:grid-cols-2">
      <h2 class="font-display text-3xl leading-tight md:text-4xl">{title}</h2>
      {lead ? <p class="text-muted-foreground md:pt-2">{lead}</p> : null}
    </div>
    <div class="mt-10 grid gap-8 md:grid-cols-2">
      <div class="divide-y border-b">
        {items.map((item, i) => (
          <details name="feature-list" open={i === 0} class="group">
            <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-display text-lg [&::-webkit-details-marker]:hidden">
              {item.title}
              <i
                data-lucide="plus"
                class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
                aria-hidden="true"
              ></i>
            </summary>
            <p class="pb-5 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
          </details>
        ))}
      </div>
      <div class="min-w-0">{panel}</div>
    </div>
  </section>
);
