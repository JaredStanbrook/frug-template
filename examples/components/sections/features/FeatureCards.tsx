import type { Child } from "hono/jsx";

export interface FeatureCard {
  title: string;
  body: string;
  link?: { label: string; href: string };
  visual?: Child;
}

/** Three cards: a line of text and a link, above a picture of the thing when there is one. */
export const FeatureCards = ({ title, cards }: { title: string; cards: FeatureCard[] }) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <h2 class="font-display mb-8 text-3xl text-balance md:text-4xl">{title}</h2>
    <ul class="grid gap-4 md:grid-cols-3">
      {cards.map((card) => (
        <li class="flex flex-col overflow-hidden rounded-xl border bg-base-100">
          <div class="space-y-1 p-5">
            <h3 class="font-medium">{card.title}</h3>
            <p class="text-sm leading-relaxed text-base-content/70">{card.body}</p>
            {card.link ? (
              <a
                href={card.link.href}
                class="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
              >
                {card.link.label}
              </a>
            ) : null}
          </div>
          {card.visual ? <div class="mt-auto min-w-0 px-5 pb-5">{card.visual}</div> : null}
        </li>
      ))}
    </ul>
  </section>
);
