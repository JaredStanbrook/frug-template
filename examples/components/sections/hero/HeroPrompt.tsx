import type { Child } from "hono/jsx";
import { Glow } from "../../ui/Glow";
import { PromptBox } from "../../ui/PromptBox";

/**
 * For a product you use by typing: the headline, then its own input box on a
 * glow, then a few things to try. The page starts with the product working
 * rather than a picture of it.
 */
export const HeroPrompt = ({
  title,
  lead,
  prompt,
  suggestions = [],
}: {
  title: Child;
  lead?: Child;
  prompt: { label: string; placeholder: string };
  suggestions?: string[];
}) => (
  <section class="relative isolate overflow-hidden px-4 pt-16 pb-24 md:pt-28 md:pb-36">
    <Glow class="opacity-60 dark:opacity-45" />
    <div class="mx-auto max-w-2xl space-y-5 text-center">
      <h1 class="font-display text-4xl leading-tight md:text-6xl">{title}</h1>
      {lead ? (
        <p class="mx-auto max-w-xl text-lg leading-relaxed text-muted-foreground">{lead}</p>
      ) : null}
    </div>
    <PromptBox class="mx-auto mt-10 max-w-2xl" {...prompt} />
    {suggestions.length ? (
      <ul class="mx-auto mt-5 flex max-w-2xl flex-wrap justify-center gap-2" aria-label="Try">
        {suggestions.map((s) => (
          <li>
            <a
              href="#"
              class="inline-flex h-11 items-center rounded-full border bg-background/80 px-4 text-sm hover:bg-accent"
            >
              {s}
            </a>
          </li>
        ))}
      </ul>
    ) : null}
  </section>
);
