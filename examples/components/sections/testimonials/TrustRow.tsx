import type { Child } from "hono/jsx";

/**
 * One line on security: a claim, the certifications as small seals, and a
 * link to the detail. Only list what the company actually holds.
 */
export const TrustRow = ({
  title,
  seals,
  action,
}: {
  title: Child;
  seals: string[];
  action?: Child;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-8">
    <div class="flex flex-col gap-6 rounded-2xl border p-6 md:flex-row md:items-center md:justify-between">
      <p class="font-medium">{title}</p>
      <div class="flex flex-wrap items-center gap-3">
        <ul class="flex gap-3">
          {seals.map((seal) => (
            <li class="inline-flex size-16 items-center justify-center rounded-full border px-1.5 text-center text-xs leading-tight font-semibold text-muted-foreground uppercase">
              {seal}
            </li>
          ))}
        </ul>
        {action}
      </div>
    </div>
  </section>
);
