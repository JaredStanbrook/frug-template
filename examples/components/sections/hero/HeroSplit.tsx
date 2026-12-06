import type { Child } from "hono/jsx";

/**
 * A very large headline and its actions on the left, one mark in the middle,
 * and a short list of ways in on the right. For a platform with several
 * audiences: each finds its own entry in the list.
 */
export const HeroSplit = ({
  title,
  actions,
  mark,
  entries,
}: {
  title: Child;
  actions: Child;
  mark: Child;
  entries: { label: string; href: string }[];
}) => (
  <section class="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-16 pb-20 md:pt-28 md:pb-32 lg:grid-cols-[1.4fr_1fr_0.8fr]">
    <div class="space-y-8">
      <h1 class="font-display text-5xl leading-none md:text-7xl">{title}</h1>
      <div class="flex flex-wrap gap-3">{actions}</div>
    </div>
    <div class="flex justify-center">{mark}</div>
    <ul class="space-y-1">
      {entries.map((entry) => (
        <li>
          <a
            href={entry.href}
            class="inline-flex min-h-11 items-center text-base-content/70 transition-colors hover:text-base-content"
          >
            {entry.label}
          </a>
        </li>
      ))}
    </ul>
  </section>
);
