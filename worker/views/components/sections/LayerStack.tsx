/**
 * Stacked bars, one per layer, drawn as outlines on the card, down to the
 * foundation filled with `--primary`. (The example's version tints each bar
 * a step stronger; in this theme the tints read as pastel.)
 */
export const LayerStack = ({
  title,
  lead,
  layers,
}: {
  title: string;
  lead?: string;
  layers: { name: string; body: string }[];
}) => (
  <section class="mx-auto max-w-6xl px-4 py-16 md:py-24">
    <h2 class="font-display text-3xl md:text-4xl">{title}</h2>
    {lead ? <p class="mt-3 max-w-2xl text-base-content/70">{lead}</p> : null}
    <ol class="mt-10 space-y-2">
      {layers.map((layer, i) => {
        const last = i === layers.length - 1;
        return (
          <li
            class={`grid gap-1 rounded-md px-5 py-4 sm:grid-cols-[12rem_1fr] sm:items-center ${
              last ? "bg-primary text-primary-content" : "border border-base-content/50 bg-base-100"
            }`}
          >
            <span class="font-display text-lg">{layer.name}</span>
            <span class="text-sm">{layer.body}</span>
          </li>
        );
      })}
    </ol>
  </section>
);
