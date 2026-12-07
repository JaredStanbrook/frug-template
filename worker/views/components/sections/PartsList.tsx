// Adapted from HyperUI marketing/feature-grids #2 (MIT) https://hyperui.dev/components/marketing/feature-grids
import type { Child } from "hono/jsx";

/**
 * A heading beside a dense list of what is included, two to a row on wider
 * screens. Each item has an icon in a hairline box, a title and a sentence.
 * HyperUI's list was one column; two keep six items to a glance.
 *
 * Motion: the heading rises in, then the items in turn as the list scrolls
 * into view. Give each icon `draw-icon` (and its shapes pathLength="1") and
 * it draws itself as its item arrives. The items are not links, so the
 * hover is only a darker edge on the icon's box: nothing that says "click".
 */
export const PartsList = ({
  title,
  lead,
  items,
}: {
  title: string;
  lead?: string;
  items: { icon: Child; title: string; body: Child }[];
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
      <div data-reveal class="reveal">
        <h2 class="font-display text-3xl leading-tight md:text-4xl">{title}</h2>
        {lead ? <p class="mt-4 leading-relaxed text-base-content/70">{lead}</p> : null}
      </div>
      <ul data-reveal class="stagger grid gap-x-10 gap-y-8 sm:grid-cols-2">
        {items.map((item) => (
          <li class="group flex items-start gap-4">
            <span
              class="shrink-0 rounded-lg border bg-base-100 p-2.5 transition-colors duration-200 group-hover:border-base-content/30"
              aria-hidden="true"
            >
              {item.icon}
            </span>
            <div>
              <h3 class="font-semibold">{item.title}</h3>
              <p class="mt-1 text-sm leading-relaxed text-base-content/70">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
