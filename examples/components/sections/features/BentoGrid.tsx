import type { Child } from "hono/jsx";
import { Check } from "../../ui/Check";

export interface BentoCard {
  title: string;
  /** A lucide icon name from the template's registry, shown before the title. */
  icon?: string;
  /** One sentence. Wrap the words that matter in <strong>: the rest reads muted. */
  body: Child;
  /** A short list under the body, for the large card. */
  points?: string[];
  visual?: Child;
}

/**
 * Products as a grid of cards, four across: the first spans two columns and
 * says the most, the rest are one product each. Each card is a line of text
 * over a drawn picture. `after` is a closing line under the grid.
 */
export const BentoGrid = ({ cards, after }: { cards: BentoCard[]; after?: Child }) => (
  <section class="mx-auto max-w-6xl px-4 py-12">
    <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card, i) => (
        <li
          class={`flex min-h-72 flex-col overflow-hidden rounded-xl border bg-base-100 ${i === 0 ? "sm:col-span-2" : ""}`}
        >
          <div class={i === 0 ? "grid flex-1 sm:grid-cols-2" : "flex flex-1 flex-col"}>
            <div class="space-y-3 p-6">
              <h3 class="flex items-center gap-2 font-medium">
                {card.icon ? (
                  <i data-lucide={card.icon} class="size-4" aria-hidden="true"></i>
                ) : null}
                {card.title}
              </h3>
              <p class="text-base-content/70 [&_strong]:font-normal [&_strong]:text-base-content">
                {card.body}
              </p>
              {card.points ? (
                <ul class="space-y-1.5 pt-4 text-sm">
                  {card.points.map((point) => (
                    <li class="flex items-center gap-2">
                      <Check />
                      {point}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {card.visual ? <div class="mt-auto min-w-0 p-4 pt-0">{card.visual}</div> : null}
          </div>
        </li>
      ))}
    </ul>
    {after ? (
      <p class="mt-8 text-xl md:text-2xl [&_strong]:font-normal [&_strong]:text-base-content text-base-content/70">
        {after}
      </p>
    ) : null}
  </section>
);
