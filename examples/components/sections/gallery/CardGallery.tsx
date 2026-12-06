import type { Child } from "hono/jsx";

export interface GalleryItem {
  title: string;
  body: string;
  href?: string;
  /** A small line above the title: a maker, a kind, a stack. */
  meta?: string;
  visual?: Child;
  /** Spans two columns on a wide screen. */
  wide?: boolean;
}

const cols = { 3: "sm:grid-cols-2 lg:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" };

/**
 * A grid of cards to browse: templates, community projects, case studies.
 * Each card is one link. Give the ones that matter `wide` and a picture.
 */
export const CardGallery = ({
  title,
  muted,
  more,
  items,
  columns = 3,
}: {
  title: string;
  muted?: string;
  more?: { label: string; href: string };
  items: GalleryItem[];
  columns?: 3 | 4;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <div class="mb-10 flex flex-wrap items-end justify-between gap-4">
      <h2 class="font-display text-3xl text-balance md:text-4xl">
        {title}
        {muted ? <span class="block text-base-content/70">{muted}</span> : null}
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
    <ul class={`grid gap-4 ${cols[columns]}`}>
      {items.map((item) => (
        <li class={item.wide ? "lg:col-span-2" : ""}>
          <a
            href={item.href ?? "#"}
            class="flex h-full flex-col overflow-hidden rounded-xl border bg-base-100 transition-colors hover:border-base-content/50"
          >
            {item.visual ? <div class="min-w-0 border-b bg-base-300">{item.visual}</div> : null}
            <div class="space-y-1 p-5">
              {item.meta ? <p class="text-xs text-base-content/70">{item.meta}</p> : null}
              <h3 class="font-medium">{item.title}</h3>
              <p class="text-sm leading-relaxed text-base-content/70">{item.body}</p>
            </div>
          </a>
        </li>
      ))}
    </ul>
  </section>
);
