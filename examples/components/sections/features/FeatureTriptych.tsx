import type { Child } from "hono/jsx";

/**
 * A big claim, then three columns: the product, one customer's outcome in a
 * single large sentence, and the features behind it as a short list.
 */
export const FeatureTriptych = ({
  title,
  visual,
  outcome,
  features,
  flip = false,
}: {
  title: string;
  visual: Child;
  outcome: Child;
  features: { label: string; href: string }[];
  flip?: boolean;
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-28">
    <h2
      class={`font-display max-w-3xl text-4xl leading-none md:text-5xl ${flip ? "md:ml-auto" : ""}`}
    >
      {title}
    </h2>
    <div class="mt-12 grid items-center gap-10 lg:grid-cols-[2fr_1fr]">
      <div class={`min-w-0 ${flip ? "lg:order-last" : ""}`}>{visual}</div>
      <div class="space-y-8">
        <p class="text-2xl leading-snug">{outcome}</p>
        <div>
          <h3 class="text-sm text-muted-foreground">Features</h3>
          <ul class="mt-2">
            {features.map((f) => (
              <li>
                <a
                  href={f.href}
                  class="inline-flex min-h-11 items-center text-sm font-medium hover:underline"
                >
                  {f.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  </section>
);
