// Adapted from HyperUI marketing/faqs #2 (MIT) https://hyperui.dev/components/marketing/faqs
import type { Child } from "hono/jsx";

/**
 * Questions as rows that open in place (`<details>`: no script, and the
 * answers are in the page for search). Laid out like PartsList, heading
 * beside the list, so the two sections share a left edge. No space below:
 * it ends a page, and the footer's margin spaces it.
 *
 * Motion: the rows rise in turn as the list scrolls into view; an answer
 * slides open and closed (`accordion`, where the browser can animate to
 * `auto`) while the chevron turns. `data-stay-open` keeps an answer open when
 * the reader clicks elsewhere: main.ts closes other open <details> (menus)
 * on an outside click.
 */
export const Faq = ({ title, items }: { title: string; items: { q: string; a: Child }[] }) => (
  <section class="mx-auto max-w-6xl px-4 pt-16 md:pt-24">
    <div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16">
      <h2 data-reveal class="reveal font-display text-3xl leading-tight md:text-4xl">
        {title}
      </h2>
      <div data-reveal class="stagger divide-y border-y">
        {items.map((item) => (
          <details
            data-stay-open
            class="accordion group [&_summary::-webkit-details-marker]:hidden"
          >
            <summary class="group/q flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-3 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              {item.q}
              <svg
                aria-hidden="true"
                class="size-5 shrink-0 text-base-content/70 transition duration-300 ease-enter group-open:-rotate-180 group-hover/q:text-base-content motion-reduce:transition-none"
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
