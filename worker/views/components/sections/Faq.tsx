/** Questions as rows that open in place (`<details>`: no script, and it works for search). */
export const Faq = ({ title, items }: { title: string; items: { q: string; a: string }[] }) => (
  <section class="mx-auto grid max-w-6xl gap-8 px-4 py-16 md:grid-cols-[1fr_2fr] md:py-24">
    <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
    <div class="divide-y border-y">
      {items.map((item) => (
        <details class="group">
          <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
            {item.q}
            <i
              data-lucide="plus"
              class="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
              aria-hidden="true"
            ></i>
          </summary>
          <p class="max-w-2xl pb-5 leading-relaxed text-muted-foreground">{item.a}</p>
        </details>
      ))}
    </div>
  </section>
);
