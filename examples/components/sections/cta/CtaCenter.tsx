import type { Child } from "hono/jsx";

/** The page's last word: one short line and its action (or two), centred. */
export const CtaCenter = ({ title, action }: { title: Child; action: Child }) => (
  <section class="mx-auto max-w-6xl px-4 py-24 text-center md:py-32">
    <h2 class="font-display text-3xl text-balance md:text-4xl">{title}</h2>
    <div class="mt-8 flex flex-wrap justify-center gap-3">{action}</div>
  </section>
);
