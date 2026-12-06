import type { Child } from "hono/jsx";

/**
 * One customer story told large (their mark, a quote, who said it) beside a
 * column of shorter ones. The large card is the site's accent, so it is the
 * one loud thing in the section.
 */
export const StorySpotlight = ({
  title,
  muted,
  more,
  story,
  others,
}: {
  title: string;
  muted?: string;
  more?: { label: string; href: string };
  story: { mark: Child; summary: string; quote: string; person: string; href: string };
  others: { mark: Child; result: string; href: string }[];
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <div class="mb-10 flex flex-wrap items-end justify-between gap-4">
      <h2 class="font-display text-3xl text-balance md:text-4xl">
        {muted ? <span class="block text-base-content/70">{muted}</span> : null}
        {title}
      </h2>
      {more ? (
        <a
          href={more.href}
          class="inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-primary"
        >
          {more.label}
        </a>
      ) : null}
    </div>
    <div class="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <figure class="flex flex-col justify-between gap-12 rounded-xl bg-primary p-6 text-primary-content md:p-10">
        <div class="space-y-2">
          {story.mark}
          <p class="text-sm opacity-90">{story.summary}</p>
        </div>
        <div class="space-y-6">
          <blockquote class="text-xl leading-snug md:text-2xl">"{story.quote}"</blockquote>
          <figcaption class="text-sm opacity-90">{story.person}</figcaption>
          <a
            href={story.href}
            class="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
          >
            Read the story
          </a>
        </div>
      </figure>
      <ul class="grid gap-4">
        {others.map((o) => (
          <li>
            <a
              href={o.href}
              class="flex h-full flex-col justify-between gap-6 rounded-xl border bg-base-100 p-5 hover:border-base-content/50"
            >
              {o.mark}
              <span class="text-sm">{o.result}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  </section>
);
