import type { Child } from "hono/jsx";

/**
 * One feature per band: a short text column and a large visual, on a panel.
 * The heading is one sentence in two tones, the claim in ink and its detail
 * greyed, so it reads as a sentence rather than a title and a subtitle.
 * Alternate `flip` down the page.
 */
export const FeatureRow = ({
  title,
  detail,
  children,
  visual,
  flip = false,
}: {
  title: string;
  detail: string;
  children?: Child;
  visual: Child;
  flip?: boolean;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-3">
    <div
      class={`grid items-center gap-8 rounded-xl bg-base-300 p-6 md:gap-12 md:p-10 ${
        flip ? "md:grid-cols-[1.9fr_1fr]" : "md:grid-cols-[1fr_1.9fr]"
      }`}
    >
      <div class={`min-w-0 space-y-6 ${flip ? "md:order-last" : ""}`}>
        <h2 class="font-display text-2xl leading-snug">
          {title} <span class="text-base-content/70">{detail}</span>
        </h2>
        {children}
      </div>
      <div class="min-w-0">{visual}</div>
    </div>
  </section>
);
