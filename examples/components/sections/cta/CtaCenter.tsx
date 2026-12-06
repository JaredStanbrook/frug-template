import type { Child } from "hono/jsx";

/** The page's last word: one short line and the one action, centred. */
export const CtaCenter = ({ title, action }: { title: string; action: Child }) => (
  <section class="mx-auto max-w-6xl px-4 py-24 text-center md:py-32">
    <h2 class="font-display text-3xl md:text-5xl">{title}</h2>
    <div class="mt-8 flex justify-center">{action}</div>
  </section>
);
