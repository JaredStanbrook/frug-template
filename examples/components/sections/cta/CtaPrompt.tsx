import { Glow } from "../../ui/Glow";
import { PromptBox } from "../../ui/PromptBox";

/** The close for a product you use by typing: one line and its input box, on a glow. */
export const CtaPrompt = ({
  title,
  prompt,
}: {
  title: string;
  prompt: { label: string; placeholder: string };
}) => (
  <section class="relative isolate overflow-hidden px-4 pt-24 pb-32 text-center md:pt-32 md:pb-44">
    <Glow />
    <h2 class="font-display text-3xl md:text-5xl">{title}</h2>
    <PromptBox class="mx-auto mt-10 max-w-xl" {...prompt} />
  </section>
);
