export interface Quote {
  quote: string;
  name: string;
  role: string;
}

/**
 * Plain quotes in a grid: the words, then who said them. No cards and no
 * stars. The initials stand in for a photo; a real site uses one, with alt="".
 */
export const QuoteGrid = ({ title, quotes }: { title?: string; quotes: Quote[] }) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    {title ? <h2 class="font-display mb-12 text-center text-3xl md:text-4xl">{title}</h2> : null}
    <ul class="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {quotes.map((q) => (
        <li>
          <figure class="space-y-4">
            <blockquote class="leading-relaxed">"{q.quote}"</blockquote>
            <figcaption class="flex items-center gap-3 text-sm">
              <span
                aria-hidden="true"
                class="inline-flex size-9 items-center justify-center rounded-full bg-secondary font-medium text-secondary-foreground"
              >
                {q.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </span>
              <span>
                <span class="block font-medium">{q.name}</span>
                <span class="block text-muted-foreground">{q.role}</span>
              </span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  </section>
);
