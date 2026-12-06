// Adapted from HyperUI marketing/faqs #2 (MIT) https://hyperui.dev/components/marketing/faqs
import type { Child } from "hono/jsx";

/**
 * Questions as rows that open in place (`<details>`: no script, and the
 * answers are in the page for search). Laid out like PartsList, heading
 * beside the list, so the two sections share a left edge. No space below:
 * it ends a page, and the footer's margin spaces it.
 */
export const Faq = ({ title, items }: { title: string; items: { q: string; a: Child }[] }) => (
  <section class="mx-auto max-w-6xl px-4 pt-16 md:pt-24">
    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
      <h2 class="font-display text-3xl leading-tight md:text-4xl">{title}</h2>
      <div class="divide-y border-y">
        {items.map((item) => (
          <details class="group [&_summary::-webkit-details-marker]:hidden">
            <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium">
              {item.q}
              <svg
                aria-hidden="true"
                class="size-5 shrink-0 text-base-content/70 transition-transform duration-300 group-open:-rotate-180"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </summary>
            <p class="max-w-2xl pb-5 leading-relaxed text-base-content/70">{item.a}</p>
          </details>
        ))}
      </div>
    </div>
  </section>
);
